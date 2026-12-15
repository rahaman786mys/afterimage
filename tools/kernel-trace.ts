/**
 * Convert `traceprinter` output from a QNX kernel trace into AFTERIMAGE evidence.
 *
 * Inputs (default paths, override with --out / positional args):
 *   evidence/qnx/kernel-header-qemu.txt   traceprinter header block
 *   evidence/qnx/kernel-thread-qemu.txt   THREAD events for the engine pid
 *   evidence/qnx/kernel-comm-qemu.txt     COMM events for the engine pid
 *   evidence/qnx/qemu-sync-trace.ndjson   the run's own NDJSON (same execution)
 *
 * Outputs:
 *   evidence/qnx/kernel-events.ndjson     filtered kernel events, ns timestamps
 *   evidence/qnx/kernel-summary.json      counts, correlation residuals, provenance
 *   web/src/data/kernel-evidence.json     per-job kernel context for the Studio
 *
 * The trace's `t:` field is the 64-bit cycle counter since boot. It is converted
 * to nanoseconds with the TRACE_CYCLES_PER_SEC value in the header. The run's
 * NDJSON uses a monotonic clock with its own origin (engine start), so the two
 * timelines are aligned by a single fitted offset and the residuals are reported.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

type KernelEvent = {
  t_ns: number;
  t_cycles: string;
  cpu: number;
  cls: 'THREAD' | 'COMM';
  event: string;
  pid?: number;
  tid?: number;
  rcvid?: string;
};

const headerPath = 'evidence/qnx/kernel-header-qemu.txt';
const threadPath = 'evidence/qnx/kernel-thread-qemu.txt';
const commPath = 'evidence/qnx/kernel-comm-qemu.txt';
const runPath = 'evidence/qnx/qemu-sync-trace.ndjson';

const headerText = readFileSync(headerPath, 'utf8');
const header: Record<string, string> = {};
for (const line of headerText.split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z_]+)::\s*(.+)$/);
  if (m) header[m[1]] = m[2].trim();
}
const cyclesPerSec = Number(header.TRACE_CYCLES_PER_SEC);
if (!Number.isFinite(cyclesPerSec) || cyclesPerSec <= 0) {
  throw new Error(`bad TRACE_CYCLES_PER_SEC: ${header.TRACE_CYCLES_PER_SEC}`);
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function parseEvents(text: string, cls: 'THREAD' | 'COMM'): KernelEvent[] {
  const out: KernelEvent[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^t:0x([0-9a-fA-F]+)\s+CPU:(\d+)\s+(THREAD|COMM)\s*:(\w+)\s*(.*)$/);
    if (!m) continue;
    const cycles = BigInt(`0x${m[1]}`);
    const t_ns = (Number(cycles) * 1e9) / cyclesPerSec;
    const ev: KernelEvent = {
      t_ns: Math.round(t_ns),
      t_cycles: m[1],
      cpu: Number(m[2]),
      cls,
      event: m[4],
    };
    const rest = m[5];
    const pid = rest.match(/pid:(\d+)/);
    if (pid) ev.pid = Number(pid[1]);
    const tid = rest.match(/tid:(\d+)/);
    if (tid) ev.tid = Number(tid[1]);
    const rcvid = rest.match(/rcvid:(0x[0-9a-fA-F]+)/);
    if (rcvid) ev.rcvid = rcvid[1];
    out.push(ev);
  }
  return out.sort((a, b) => a.t_ns - b.t_ns);
}

const threadEvents = parseEvents(readFileSync(threadPath, 'utf8'), 'THREAD');
const commEvents = parseEvents(readFileSync(commPath, 'utf8'), 'COMM');

// Per-tid state timelines, for the inspector.
const byTid = new Map<number, KernelEvent[]>();
for (const ev of threadEvents) {
  if (ev.tid === undefined) continue;
  const list = byTid.get(ev.tid) ?? [];
  list.push(ev);
  byTid.set(ev.tid, list);
}
const lastStateBefore = (tid: number, t_ns: number): KernelEvent | null => {
  const list = byTid.get(tid);
  if (!list) return null;
  let lo = 0;
  let hi = list.length - 1;
  let best: KernelEvent | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].t_ns <= t_ns) {
      best = list[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
};

// The run's own records.
type Job = {
  job_id: number;
  ipc_start_ns: number;
  ipc_return_ns: number;
  ipc_status: string;
  status: string;
  measured: boolean;
};
const runLines = readFileSync(runPath, 'utf8').split(/\r?\n/).filter(Boolean);
const jobs: Job[] = [];
let runRecord: Record<string, unknown> | null = null;
for (const line of runLines) {
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(line) as Record<string, unknown>;
  } catch {
    continue;
  }
  if (obj.type === 'run') runRecord = obj;
  if (obj.type === 'job') jobs.push(obj as unknown as Job);
}

// Group COMM events into request triples: SND_MESSAGE → REC_MESSAGE → REPLY_MESSAGE.
const triples: { snd: KernelEvent; rec: KernelEvent; reply: KernelEvent }[] = [];
let pendingSnd: KernelEvent | null = null;
let pendingRec: KernelEvent | null = null;
for (const ev of commEvents) {
  if (ev.event === 'SND_MESSAGE') {
    pendingSnd = ev;
    pendingRec = null;
  } else if (ev.event === 'REC_MESSAGE' && pendingSnd) {
    pendingRec = ev;
  } else if (ev.event === 'REPLY_MESSAGE' && pendingSnd && pendingRec && ev.tid === 3) {
    triples.push({ snd: pendingSnd, rec: pendingRec, reply: ev });
    pendingSnd = null;
    pendingRec = null;
  } else if (ev.event === 'MSG_ERROR') {
    pendingSnd = null;
    pendingRec = null;
  }
}

// Pair triples with completed jobs in order. Both sides are ordered by request.
const completed = jobs.filter((j) => j.ipc_status === 'ok');
const pairCount = Math.min(triples.length, completed.length);
const offsets: number[] = [];
for (let i = 0; i < pairCount; i++) {
  offsets.push(triples[i].snd.t_ns - completed[i].ipc_start_ns);
}
offsets.sort((a, b) => a - b);
const offsetNs = offsets.length ? offsets[Math.floor(offsets.length / 2)] : 0;

const residuals: number[] = [];
const perJob: Record<string, unknown> = {};
for (let i = 0; i < pairCount; i++) {
  const job = completed[i];
  const triple = triples[i];
  const sndRel = triple.snd.t_ns - offsetNs;
  const recRel = triple.rec.t_ns - offsetNs;
  const replyRel = triple.reply.t_ns - offsetNs;
  const residual = sndRel - job.ipc_start_ns;
  residuals.push(residual);

  // The service thread is tid 2 (THRECEIVE); the worker is tid 3 (THREPLY while
  // waiting). traceprinter attributes COMM REPLY_MESSAGE to the receiving
  // worker tid 3, which is why the triple filter above uses tid 3.
  const workerBefore = lastStateBefore(3, triple.snd.t_ns);
  const workerAfter = lastStateBefore(3, triple.reply.t_ns);
  const serviceAtRec = lastStateBefore(2, triple.rec.t_ns);
  const serviceAtReply = lastStateBefore(2, triple.reply.t_ns);

  perJob[String(job.job_id)] = {
    snd_ns: Math.round(sndRel),
    rec_ns: Math.round(recRel),
    reply_ns: Math.round(replyRel),
    residual_ns: Math.round(residual),
    worker_before: workerBefore?.event ?? null,
    worker_after: workerAfter?.event ?? null,
    service_at_rec: serviceAtRec?.event ?? null,
    service_at_reply: serviceAtReply?.event ?? null,
  };
}

residuals.sort((a, b) => a - b);
const pick = (q: number) => (residuals.length ? Math.round(residuals[Math.min(residuals.length - 1, Math.floor(q * residuals.length))]) : 0);

const counts: Record<string, Record<string, number>> = { THREAD: {}, COMM: {} };
for (const ev of threadEvents) counts.THREAD[ev.event] = (counts.THREAD[ev.event] ?? 0) + 1;
for (const ev of commEvents) counts.COMM[ev.event] = (counts.COMM[ev.event] ?? 0) + 1;

const first = Math.min(threadEvents[0]?.t_ns ?? 0, commEvents[0]?.t_ns ?? 0);
const last = Math.max(threadEvents.at(-1)?.t_ns ?? 0, commEvents.at(-1)?.t_ns ?? 0);

const summary = {
  source: 'QNX_QEMU',
  target: 'qemu',
  kernel: {
    version: header.TRACE_KERNEL_VERSION,
    release: header.TRACE_SYS_RELEASE,
    machine: header.TRACE_MACHINE,
    cpus: Number(header.TRACE_CPU_NUM),
    traceDate: header.TRACE_DATE,
    bootDate: header.TRACE_BOOT_DATE,
    cyclesPerSec,
    traceloggerArgs: header.TRACE_TRACELOGGER_ARGS,
    traceprinter: (headerText.match(/TRACEPRINTER version ([0-9.]+)/) ?? [])[1] ?? null,
  },
  window: { first_ns: Math.round(first), last_ns: Math.round(last), duration_ns: Math.round(last - first) },
  counts: {
    thread: threadEvents.length,
    comm: commEvents.length,
    byClass: counts,
    requests: triples.length,
  },
  correlation: {
    paired: pairCount,
    completedJobs: completed.length,
    offset_ns: Math.round(offsetNs),
    residual_ns: { median: pick(0.5), p95: pick(0.95), max: Math.round(residuals.at(-1) ?? 0), min: Math.round(residuals[0] ?? 0) },
  },
  files: {
    header: { path: headerPath, sha256: sha256(headerText) },
    thread: { path: threadPath, sha256: sha256(readFileSync(threadPath, 'utf8')) },
    comm: { path: commPath, sha256: sha256(readFileSync(commPath, 'utf8')) },
    run: { path: runPath, sha256: sha256(readFileSync(runPath, 'utf8')) },
  },
  runId: runRecord?.run_id ?? null,
  pairId: runRecord?.pair_id ?? null,
};

const eventsNdjson =
  [...threadEvents.map((e) => ({ ...e, class: 'THREAD' })), ...commEvents.map((e) => ({ ...e, class: 'COMM' }))]
    .sort((a, b) => a.t_ns - b.t_ns)
    .map((e) => JSON.stringify(e))
    .join('\n') + '\n';

const studio = {
  source: summary.source,
  runId: summary.runId,
  syncSha256: summary.files.run.sha256,
  kernel: summary.kernel,
  counts: summary.counts,
  correlation: summary.correlation,
  window: summary.window,
  jobs: perJob,
};

writeFileSync('evidence/qnx/kernel-events.ndjson', eventsNdjson);
writeFileSync('evidence/qnx/kernel-summary.json', JSON.stringify(summary, null, 2) + '\n');
writeFileSync('web/src/data/kernel-evidence.json', JSON.stringify(studio, null, 2) + '\n');

console.log(`kernel events: ${threadEvents.length} THREAD + ${commEvents.length} COMM`);
console.log(`requests: ${triples.length}, paired: ${pairCount}, offset: ${Math.round(offsetNs)} ns`);
console.log(`residual: median ${pick(0.5)} ns, p95 ${pick(0.95)} ns, max ${Math.round(residuals.at(-1) ?? 0)} ns`);
console.log(`wrote evidence/qnx/kernel-events.ndjson, evidence/qnx/kernel-summary.json, web/src/data/kernel-evidence.json`);
