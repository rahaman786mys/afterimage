import { parseTrace, TraceValidationError } from '../analysis/parse';
import type { Trace } from '../analysis/types';

export const REPO_URL = 'https://github.com/rahaman786mys/afterimage';
export const REPORT_URL = `${REPO_URL}/blob/main/reports/AFTERIMAGE-REPORT.md`;

export interface FixturePair {
  id: string;
  label: string;
  description: string;
  syncFile: string;
  queuedFile: string;
  scale: string;
}

export const FIXTURE_PAIRS: FixturePair[] = [
  {
    id: 'demo01',
    label: '80 ms service stall',
    description: 'The signature pair. A preview service stalls for 80 ms at request 160.',
    syncFile: 'sync.ndjson',
    queuedFile: 'queued.ndjson',
    scale: '400 jobs · 10 ms period · 8 ms deadline',
  },
  {
    id: 'control01',
    label: 'No service delay',
    description: 'The control pair. Same workload without the injected delay.',
    syncFile: 'control-sync.ndjson',
    queuedFile: 'control-queued.ndjson',
    scale: '400 jobs · 10 ms period · 8 ms deadline',
  },
  {
    id: 'timeout01',
    label: 'IPC timeout path',
    description: 'The service delay exceeds the 250 ms IPC timeout in synchronous mode.',
    syncFile: 'timeout-sync.ndjson',
    queuedFile: 'timeout-queued.ndjson',
    scale: '300 ms stall · 250 ms timeout',
  },
  {
    id: 'pressure01',
    label: 'Queue pressure',
    description: 'The decoupled queue is reduced to capacity 2 under the 80 ms stall.',
    syncFile: 'pressure-sync.ndjson',
    queuedFile: 'pressure-queued.ndjson',
    scale: 'queue capacity 2 · 80 ms stall',
  },
  {
    id: 'qnxqemu01',
    label: 'QNX 8.0 QEMU run',
    description: 'Native QNX 8.0 engine under QEMU on x86_64, with a captured kernel trace. Source QNX_QEMU, target qemu.',
    syncFile: 'qnx-qemu-sync.ndjson',
    queuedFile: 'qnx-qemu-queued.ndjson',
    scale: '400 jobs · 10 ms period · 8 ms deadline · QEMU',
  },
  {
    id: 'qnxqemu02',
    label: 'QNX 8.0 QEMU — queue pressure',
    description: 'Native QNX 8.0 engine under QEMU on x86_64, queue capacity 2. NDJSON only: no kernel trace was captured for this workload.',
    syncFile: 'qnx-qemu-pressure-sync.ndjson',
    queuedFile: 'qnx-qemu-pressure-queued.ndjson',
    scale: '400 jobs · 10 ms period · 8 ms deadline · QEMU · queue 2',
  },
];

function readableError(error: unknown): string {
  if (error instanceof TraceValidationError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Unknown trace error.';
}

async function sha256(text: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function loadTraceText(text: string, fileName: string | null): Promise<Trace> {
  const trace = parseTrace(text, fileName);
  trace.hash = await sha256(text);
  return trace;
}

export async function loadTraceUrl(url: string, fileName: string): Promise<Trace> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${fileName} (${response.status}).`);
  }
  return loadTraceText(await response.text(), fileName);
}

export function assertPair(sync: Trace, queued: Trace): void {
  if (sync.run.mode !== 'sync' || queued.run.mode !== 'queued') {
    throw new Error('Pair mismatch: the first file must be a sync run and the second a queued run.');
  }
  if (sync.run.pair_id !== queued.run.pair_id) {
    throw new Error(
      `Pair mismatch: ${sync.run.pair_id} and ${queued.run.pair_id} do not describe the same experiment.`,
    );
  }
  if (sync.run.source !== queued.run.source) {
    throw new Error(`Pair mismatch: sources ${sync.run.source} and ${queued.run.source} differ.`);
  }
  const a = sync.run.config;
  const b = queued.run.config;
  const fields: Array<[string, number, number]> = [
    ['jobs', a.jobs, b.jobs],
    ['period_ns', a.period_ns, b.period_ns],
    ['deadline_ns', a.deadline_ns, b.deadline_ns],
    ['stall_job', a.stall_job, b.stall_job],
    ['stall_ns', a.stall_ns, b.stall_ns],
  ];
  const mismatch = fields.find(([, left, right]) => left !== right);
  if (mismatch) {
    throw new Error(`Pair mismatch: ${mismatch[0]} is ${mismatch[1]} vs ${mismatch[2]}.`);
  }
  if (sync.run.seed !== queued.run.seed) {
    throw new Error(`Pair mismatch: seed is ${sync.run.seed} vs ${queued.run.seed}.`);
  }
}

export async function loadPair(pair: FixturePair): Promise<{ sync: Trace; queued: Trace }> {
  const base = import.meta.env.BASE_URL;
  const [sync, queued] = await Promise.all([
    loadTraceUrl(`${base}fixtures/${pair.syncFile}`, pair.syncFile),
    loadTraceUrl(`${base}fixtures/${pair.queuedFile}`, pair.queuedFile),
  ]);
  assertPair(sync, queued);
  return { sync, queued };
}

export async function loadDemoPair(): Promise<{ sync: Trace; queued: Trace }> {
  return loadPair(FIXTURE_PAIRS[0] as FixturePair);
}

export { readableError };

