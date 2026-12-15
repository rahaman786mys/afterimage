import { computeMetrics, formatNs, formatPercent } from '../analysis/metrics';
import type { JobRecord, Trace } from '../analysis/types';
import type { FixturePair } from '../services/traces';

export function protectCsvValue(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function escapeCsv(value: string): string {
  const protectedValue = protectCsvValue(value);
  if (/[",\n\r]/.test(protectedValue)) return `"${protectedValue.replace(/"/g, '""')}"`;
  return protectedValue;
}

export function buildCsv(trace: Trace): string {
  const header = [
    'source',
    'backend',
    'target',
    'run_id',
    'job_id',
    'planned_release_ns',
    'actual_start_ns',
    'finish_ns',
    'deadline_ns',
    'response_ns',
    'slack_ns',
    'status',
    'queue_status',
    'queue_depth',
    'ipc_status',
    'preview_age_ns',
    'measured',
  ];
  const rows = trace.jobs.map((job) =>
    [
      trace.run.source,
      trace.run.backend,
      trace.run.target,
      trace.run.run_id,
      String(job.job_id),
      String(job.planned_release_ns),
      String(job.actual_start_ns),
      String(job.finish_ns),
      String(job.deadline_ns),
      String(job.response_ns),
      String(job.slack_ns),
      job.status,
      job.queue_status,
      String(job.queue_depth),
      job.ipc_status,
      String(job.preview_age_ns),
      job.measured ? 'true' : 'false',
    ]
      .map(escapeCsv)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function buildJsonEvidence(pair: FixturePair, sync: Trace, queued: Trace): string {
  const syncMetrics = computeMetrics(sync);
  const queuedMetrics = computeMetrics(queued);
  return JSON.stringify(
    {
      product: 'AFTERIMAGE',
      schema: 'afterimage.evidence/v1',
      generated_at: new Date().toISOString(),
      pair: {
        id: pair.id,
        label: pair.label,
        description: pair.description,
        scale: pair.scale,
      },
      provenance: {
        sync: sync.run.source,
        queued: queued.run.source,
        environment: sync.run.environment,
        backend: sync.run.backend,
        target: sync.run.target,
        target_source: sync.run.target_source,
        qnx_version: sync.run.qnx_version,
        note:
          sync.run.source === 'SYNTHETIC'
            ? 'Synthetic portable-simulator data. Not measured on QNX.'
            : 'Imported measurement. Verify provenance before reuse.',
      },
      config: sync.run.config,
      configs: { sync: sync.run.config, queued: queued.run.config },
      results: {
        sync: { metrics: syncMetrics, summary: sync.summary },
        queued: { metrics: queuedMetrics, summary: queued.summary },
      },
      files: {
        sync: { name: sync.fileName, hash: sync.hash, lines: sync.lineCount },
        queued: { name: queued.fileName, hash: queued.hash, lines: queued.lineCount },
      },
      limitations: [
        'A paired synthetic experiment is a model, not kernel evidence.',
        'Results depend on workload, deadline, service delay, queue capacity and drop policy.',
        'The queued architecture protects worker deadlines here, but it drops previews.',
        'No universal architecture recommendation is made.',
      ],
    },
    null,
    2,
  );
}

function jobLine(job: JobRecord | undefined): string {
  if (!job) return 'No job selected.';
  return [
    `| Field | Value |`,
    `|---|---|`,
    `| Job | ${job.job_id} |`,
    `| Planned release | ${formatNs(job.planned_release_ns)} |`,
    `| Actual start | ${formatNs(job.actual_start_ns)} |`,
    `| Finish | ${formatNs(job.finish_ns)} |`,
    `| Absolute deadline | ${formatNs(job.deadline_ns)} |`,
    `| Response | ${formatNs(job.response_ns)} |`,
    `| Slack | ${formatNs(job.slack_ns)} |`,
    `| Status | ${job.status} |`,
    `| Queue | ${job.queue_status} (depth ${job.queue_depth}) |`,
    `| IPC | ${job.ipc_status} |`,
  ].join('\n');
}

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function command(mode: 'sync' | 'queued', pair: FixturePair, trace: Trace, out: string): string {
  const c = trace.run.config;
  const backend = trace.run.source.startsWith('QNX') ? ' --backend qnx' : '';
  const target =
    trace.run.source.startsWith('QNX') && trace.run.target !== 'unknown' ? ` --target ${trace.run.target}` : '';
  return [
    './afterimage-run',
    `--mode ${mode}`,
    backend,
    target,
    `--pair-id ${shellQuote(pair.id)}`,
    `--seed ${trace.run.seed}`,
    `--period-us ${c.period_ns / 1000}`,
    `--deadline-us ${c.deadline_ns / 1000}`,
    `--jobs ${c.jobs}`,
    `--stall-job ${c.stall_job}`,
    `--stall-ms ${c.stall_ns / 1_000_000}`,
    `--timeout-ms ${c.timeout_ns / 1_000_000}`,
    `--queue-capacity ${c.queue_capacity}`,
    `--work-us ${c.work_ns / 1000}`,
    `--service-us ${c.service_ns / 1000}`,
    `--handoff-us ${c.handoff_ns / 1000}`,
    `--out ${out}`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function buildMarkdownReport(
  pair: FixturePair,
  sync: Trace,
  queued: Trace,
  selectedSync: JobRecord | undefined,
  selectedQueued: JobRecord | undefined,
): string {
  const a = computeMetrics(sync);
  const b = computeMetrics(queued);
  const source = sync.run.source;
  return `# AFTERIMAGE evidence — ${pair.label}

**Pair:** ${pair.id}  
**Source:** ${source}${source === 'SYNTHETIC' ? ' (portable simulator, not QNX evidence)' : ''}  
**Scale:** ${pair.scale}  
**Generated:** ${new Date().toISOString()}

## Method

Both runs use the same periodic workload, relative deadline, service delay trigger and seed. The synchronous run waits for the preview reply in \`MsgSend\`. The queued run makes a bounded handoff and lets a sender thread perform the IPC. Deadline equality is on time. Skipped releases are not counted as measured jobs.

## Results

| Metric | Synchronous | Queued | Difference |
|---|---:|---:|---:|
| Scheduled | ${a.scheduled} | ${b.scheduled} | — |
| Measured | ${a.measured} | ${b.measured} | — |
| Executed | ${a.executed} | ${b.executed} | — |
| On time | ${a.onTime} | ${b.onTime} | — |
| Late | ${a.late} | ${b.late} | — |
| Skipped releases | ${a.skipped} | ${b.skipped} | — |
| Executed lateness | ${formatPercent(a.executedLatenessRate)} | ${formatPercent(b.executedLatenessRate)} | — |
| Scheduled affected | ${formatPercent(a.scheduledAffectedRate)} | ${formatPercent(b.scheduledAffectedRate)} | — |
| Preview drop rate | ${formatPercent(a.previewDropRate)} | ${formatPercent(b.previewDropRate)} | — |
| Median response | ${formatNs(a.response.median)} | ${formatNs(b.response.median)} | — |
| P95 response | ${formatNs(a.response.p95)} | ${formatNs(b.response.p95)} | — |
| Worst slack | ${formatNs(a.worstSlack)} | ${formatNs(b.worstSlack)} | — |
| Timeouts | ${a.timeouts} | ${b.timeouts} | — |
| Preview drops | ${a.previewDrops} | ${b.previewDrops} | — |
| Max queue depth | ${a.maxQueueDepth} | ${b.maxQueueDepth} | — |
| Worst preview age | ${formatNs(a.previewAge.max)} | ${formatNs(b.previewAge.max)} | — |

## Selected job

### Synchronous
${jobLine(selectedSync)}

### Queued
${jobLine(selectedQueued)}

## Interpretation

Observed: the synchronous run records ${a.late} late job(s) and ${a.skipped} skipped release(s); the queued run records ${b.late} late job(s), ${b.previewDrops} preview drop(s) and a maximum queue depth of ${b.maxQueueDepth}.

Calculated: synchronous executed-job lateness is ${formatPercent(a.executedLatenessRate)} (${a.late} late / ${a.executed} executed); skipped releases affect ${formatPercent(a.scheduledAffectedRate)} of scheduled releases (${a.late + a.skipped} / ${a.scheduled}). Queued executed-job lateness is ${formatPercent(b.executedLatenessRate)}; its preview drop rate is ${formatPercent(b.previewDropRate)} (${b.previewDrops} / ${b.previewRequests}). These denominators are not interchangeable.

Possible interpretation: bounded decoupling can protect a periodic worker from an optional service stall, but the queue and drop policy become part of the real-time design. This report does not establish causation beyond the configured experiment.

## Limitations

- Synthetic data is not QNX evidence.
- No kernel scheduling states are present unless a QNX trace provides them.
- Queue drops and preview age depend on capacity and service behavior.
- A single workload does not prove one architecture superior.

## Reproduce

\`\`\`bash
${command('sync', pair, sync, 'sync.ndjson')}
${command('queued', pair, queued, 'queued.ndjson')}
\`\`\`

The commands use the selected pair's recorded period, deadline, stall, timeout, queue capacity, work, service, handoff and seed. On QNX, build the native target with qcc and run the same commands on the target. The repository labels synthetic and QNX traces separately.
`;
}

export function downloadFile(name: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
