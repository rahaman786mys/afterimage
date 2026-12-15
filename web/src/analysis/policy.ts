import { computeMetrics } from './metrics';
import type { RunMetrics, Trace } from './types';

export type PolicyStatus = 'PASS' | 'FAIL' | 'INCONCLUSIVE';

export interface TimingPolicy {
  maxLateJobs?: number;
  maxSkippedReleases?: number;
  maxPreviewDrops?: number;
  maxPreviewAgeMs?: number;
  minSlackMs?: number;
  maxTimeouts?: number;
  requireCompleteTrace?: boolean;
  requireSource?: 'SYNTHETIC' | 'QNX';
}

export interface PolicyCheck {
  id: string;
  label: string;
  status: PolicyStatus;
  observed: string;
  limit: string;
  detail: string;
}

export interface PolicyReport {
  result: PolicyStatus;
  source: string;
  checks: PolicyCheck[];
  metrics: RunMetrics;
  policy: TimingPolicy;
}

const ALLOWED = new Set([
  'maxLateJobs',
  'maxSkippedReleases',
  'maxPreviewDrops',
  'maxPreviewAgeMs',
  'minSlackMs',
  'maxTimeouts',
  'requireCompleteTrace',
  'requireSource',
]);

function numberOrThrow(value: unknown, key: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${key} must be a non-negative finite number`);
  }
  return value;
}

export function parsePolicy(value: unknown): TimingPolicy {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('policy must be a JSON object');
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED.has(key)) throw new Error(`unknown policy field: ${key}`);
  }
  const policy: TimingPolicy = {};
  if (record.maxLateJobs !== undefined) policy.maxLateJobs = Math.floor(numberOrThrow(record.maxLateJobs, 'maxLateJobs'));
  if (record.maxSkippedReleases !== undefined) {
    policy.maxSkippedReleases = Math.floor(numberOrThrow(record.maxSkippedReleases, 'maxSkippedReleases'));
  }
  if (record.maxPreviewDrops !== undefined) policy.maxPreviewDrops = Math.floor(numberOrThrow(record.maxPreviewDrops, 'maxPreviewDrops'));
  if (record.maxPreviewAgeMs !== undefined) policy.maxPreviewAgeMs = numberOrThrow(record.maxPreviewAgeMs, 'maxPreviewAgeMs');
  if (record.minSlackMs !== undefined) policy.minSlackMs = numberOrThrow(record.minSlackMs, 'minSlackMs');
  if (record.maxTimeouts !== undefined) policy.maxTimeouts = Math.floor(numberOrThrow(record.maxTimeouts, 'maxTimeouts'));
  if (record.requireCompleteTrace !== undefined) {
    if (typeof record.requireCompleteTrace !== 'boolean') throw new Error('requireCompleteTrace must be a boolean');
    policy.requireCompleteTrace = record.requireCompleteTrace;
  }
  if (record.requireSource !== undefined) {
    if (record.requireSource !== 'SYNTHETIC' && record.requireSource !== 'QNX') {
      throw new Error('requireSource must be SYNTHETIC or QNX');
    }
    policy.requireSource = record.requireSource;
  }
  if (Object.keys(policy).length === 0) throw new Error('policy must contain at least one threshold');
  return policy;
}

function check(
  id: string,
  label: string,
  status: PolicyStatus,
  observed: string,
  limit: string,
  detail: string,
): PolicyCheck {
  return { id, label, status, observed, limit, detail };
}

function worstPreviewAgeMs(metrics: RunMetrics): number {
  return metrics.previewAge.max / 1_000_000;
}

function worstSlackMs(metrics: RunMetrics): number {
  return metrics.worstSlack / 1_000_000;
}

export function evaluatePolicy(trace: Trace, policy: TimingPolicy): PolicyReport {
  const metrics = computeMetrics(trace);
  const checks: PolicyCheck[] = [];
  const experimentInconclusive = metrics.experimentStatus === 'inconclusive';
  const statusFor = (hasEvidence: boolean, pass: boolean): PolicyStatus =>
    experimentInconclusive || !hasEvidence ? 'INCONCLUSIVE' : pass ? 'PASS' : 'FAIL';

  if (experimentInconclusive) {
    checks.push(check('experiment', 'Experiment status', 'INCONCLUSIVE', 'inconclusive', 'complete', 'The configured controlled delay never reached the service; timing thresholds are not decidable.'));
  }
  if (policy.maxLateJobs !== undefined) {
    const status = statusFor(metrics.executed > 0, metrics.late <= policy.maxLateJobs);
    checks.push(check('late', 'Deadline misses', status, String(metrics.late), String(policy.maxLateJobs), `${metrics.late} late job(s), executed population ${metrics.executed}`));
  }
  if (policy.maxSkippedReleases !== undefined) {
    const status = statusFor(metrics.scheduled > 0, metrics.skipped <= policy.maxSkippedReleases);
    checks.push(check('skipped', 'Skipped releases', status, String(metrics.skipped), String(policy.maxSkippedReleases), `${metrics.skipped} skipped release(s) of ${metrics.scheduled} scheduled`));
  }
  if (policy.maxPreviewDrops !== undefined) {
    const status = statusFor(metrics.previewRequests > 0, metrics.previewDrops <= policy.maxPreviewDrops);
    checks.push(check('drops', 'Preview drops', status, String(metrics.previewDrops), String(policy.maxPreviewDrops), `${metrics.previewDrops} drop(s) of ${metrics.previewRequests} preview request(s)`));
  }
  if (policy.maxPreviewAgeMs !== undefined) {
    const age = worstPreviewAgeMs(metrics);
    const status = statusFor(metrics.previewAge.count > 0, age <= policy.maxPreviewAgeMs);
    checks.push(check('age', 'Worst preview age', status, `${age.toFixed(2)} ms`, `${policy.maxPreviewAgeMs} ms`, 'maximum preview age in the trace'));
  }
  if (policy.minSlackMs !== undefined) {
    const slack = worstSlackMs(metrics);
    const status = statusFor(metrics.response.count > 0, slack >= policy.minSlackMs);
    checks.push(check('slack', 'Minimum slack', status, `${slack.toFixed(2)} ms`, `${policy.minSlackMs} ms`, 'minimum slack across measured jobs'));
  }
  if (policy.maxTimeouts !== undefined) {
    const hasIpc =
      trace.services.length > 0 || trace.jobs.some((job) => job.ipc_status !== 'not_applicable');
    const status = statusFor(hasIpc, metrics.timeouts <= policy.maxTimeouts);
    checks.push(check('timeouts', 'IPC timeouts', status, String(metrics.timeouts), String(policy.maxTimeouts), `${metrics.timeouts} timeout(s)`));
  }
  if (policy.requireCompleteTrace) {
    const incomplete = trace.jobs.filter((job) => job.status === 'unknown' || (!job.measured && job.status !== 'skipped')).length;
    checks.push(check('complete', 'Trace completeness', incomplete === 0 ? 'PASS' : 'FAIL', String(incomplete), '0', 'unknown or unmeasured non-skipped records, counted once'));
  }
  if (policy.requireSource) {
    const isQnx = trace.run.source.startsWith('QNX');
    const ok = policy.requireSource === 'QNX' ? isQnx : trace.run.source === 'SYNTHETIC';
    checks.push(check('source', 'Source requirement', ok ? 'PASS' : 'INCONCLUSIVE', trace.run.source, policy.requireSource, ok ? 'declared source satisfies the policy' : 'the declared source cannot satisfy this policy'));
  }

  const failed = checks.some((item) => item.status === 'FAIL');
  const inconclusive = checks.some((item) => item.status === 'INCONCLUSIVE');
  return {
    result: failed ? 'FAIL' : inconclusive ? 'INCONCLUSIVE' : 'PASS',
    source: trace.run.source,
    checks,
    metrics,
    policy,
  };
}

export function formatPolicyReport(report: PolicyReport): string {
  const lines = [
    'AFTERIMAGE - TIMING REGRESSION',
    '',
    ...report.checks.map(
      (item) =>
        `${item.status.padEnd(11)} ${item.label.padEnd(24)} ${item.observed.padStart(10)}  limit ${item.limit}`,
    ),
    '',
    `RESULT: ${report.result}`,
    `SOURCE: ${report.source}`,
  ];
  return lines.join('\n');
}
