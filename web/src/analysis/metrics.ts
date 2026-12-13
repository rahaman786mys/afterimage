import type { Distribution, JobRecord, RunMetrics, Trace } from './types';

function distribution(values: number[]): Distribution {
  if (values.length === 0) return { count: 0, min: 0, median: 0, p95: 0, p99: 0, max: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) => {
    const rank = Math.max(1, Math.ceil(p * sorted.length));
    return sorted[Math.min(sorted.length - 1, rank - 1)] as number;
  };
  return {
    count: sorted.length,
    min: sorted[0] as number,
    median: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
    max: sorted[sorted.length - 1] as number,
  };
}

function responseOf(job: JobRecord): number | null {
  if (!job.measured) return null;
  if (job.status === 'skipped' || job.status === 'unknown') return null;
  if (job.finish_ns <= 0) return null;
  return Math.max(0, job.finish_ns - job.planned_release_ns);
}

export function computeMetrics(trace: Trace): RunMetrics {
  const { jobs, services, summary, run } = trace;
  const onTime = jobs.filter((job) => job.status === 'on_time').length;
  const late = jobs.filter((job) => job.status === 'late').length;
  const skipped = jobs.filter((job) => job.status === 'skipped').length;
  const unknown = jobs.filter((job) => job.status === 'unknown').length;
  const measured = jobs.filter((job) => job.measured && job.status !== 'skipped' && job.status !== 'unknown').length;
  const executed = jobs.filter((job) => job.finish_ns > 0 && job.status !== 'skipped' && job.status !== 'unknown').length;
  const previewRequests = jobs.filter((job) => job.queue_status === 'accepted' || job.queue_status === 'dropped').length;
  const executedLatenessRate = executed > 0 ? late / executed : null;
  const scheduledAffectedRate = jobs.length > 0 ? (late + skipped) / jobs.length : null;
  const timeouts = jobs.filter((job) => job.ipc_status === 'timeout').length;
  const previewDrops = jobs.filter((job) => job.queue_status === 'dropped').length;
  const previewDropRate = previewRequests > 0 ? previewDrops / previewRequests : null;
  let maxQueueDepth = summary?.max_queue_depth ?? 0;
  for (const job of jobs) {
    if (job.queue_depth > maxQueueDepth) maxQueueDepth = job.queue_depth;
  }

  const responses = jobs.map(responseOf).filter((value): value is number => value !== null);
  const serviceByJob = new Map(services.map((service) => [service.job_id, service]));
  const previewAges = jobs
    .map((job) => {
      const service = serviceByJob.get(job.job_id);
      if (service?.reply_ns) return Math.max(0, service.reply_ns - job.planned_release_ns);
      return job.preview_age_ns > 0 ? job.preview_age_ns : null;
    })
    .filter((value): value is number => value !== null);

  const ipcWaits = jobs
    .filter((job) => job.ipc_return_ns > job.ipc_start_ns && job.ipc_start_ns > 0)
    .map((job) => job.ipc_return_ns - job.ipc_start_ns);

  let longestFailureRun = 0;
  let currentRun = 0;
  for (const job of jobs) {
    if (job.status === 'skipped') {
      currentRun = 0;
      continue;
    }
    if (job.status === 'late') {
      currentRun += 1;
      longestFailureRun = Math.max(longestFailureRun, currentRun);
    } else if (job.status === 'on_time') {
      currentRun = 0;
    }
  }

  const stallTriggered =
    summary?.stall_triggered ?? services.some((service) => service.delay_start_ns > 0);
  let worstSlack = 0;
  let hasSlack = false;
  for (const job of jobs) {
    if (!job.measured) continue;
    if (job.status !== 'on_time' && job.status !== 'late' && job.status !== 'error') continue;
    if (!hasSlack || job.slack_ns < worstSlack) worstSlack = job.slack_ns;
    hasSlack = true;
  }

  return {
    scheduled: jobs.length,
    measured,
    executed,
    completed: onTime + late,
    onTime,
    late,
    skipped,
    unknown,
    timeouts,
    previewRequests,
    previewDrops,
    previewDropRate,
    maxQueueDepth,
    executedLatenessRate,
    scheduledAffectedRate,
    failureRate: executedLatenessRate,
    response: distribution(responses),
    previewAge: distribution(previewAges),
    ipcWait: distribution(ipcWaits),
    worstSlack,
    longestFailureRun,
    stallTriggered,
    experimentStatus:
      run.config.stall_ns > 0 && !stallTriggered ? 'inconclusive' : (summary?.experiment_status ?? 'complete'),
  };
}

export function formatNs(ns: number): string {
  if (!Number.isFinite(ns)) return '—';
  const sign = ns < 0 ? '−' : '';
  const value = Math.abs(ns);
  if (value < 1_000) return `${sign}${value} ns`;
  if (value < 1_000_000) return `${sign}${(value / 1_000).toFixed(1)} µs`;
  if (value < 1_000_000_000) return `${sign}${(value / 1_000_000).toFixed(2)} ms`;
  return `${sign}${(value / 1_000_000_000).toFixed(3)} s`;
}

export function formatPercent(value: number | null, digits = 2): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatMs(ns: number): string {
  return `${(ns / 1_000_000).toFixed(1)} ms`;
}

export function formatSeconds(ns: number): string {
  return `${(ns / 1_000_000_000).toFixed(2)} s`;
}

export function median(values: number[]): number {
  return distribution(values).median;
}

export function deltaLabel(a: number, b: number): string {
  const delta = b - a;
  if (delta === 0) return 'no change';
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta).toLocaleString()}`;
}
