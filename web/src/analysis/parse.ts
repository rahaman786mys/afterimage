import {
  SCHEMA,
  type IpcStatus,
  type JobRecord,
  type JobStatus,
  type Mode,
  type QueueStatus,
  type RunConfig,
  type RunRecord,
  type ServiceRecord,
  type Source,
  type SummaryRecord,
  type Trace,
} from './types';

export class TraceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TraceValidationError';
  }
}

const MODES = new Set<Mode>(['sync', 'queued']);
const SOURCES = new Set<Source>(['SYNTHETIC', 'PORTABLE_HOST', 'QNX_QEMU', 'QNX_HARDWARE', 'QNX_UNKNOWN']);
const JOB_STATUSES = new Set<JobStatus>(['on_time', 'late', 'skipped', 'unknown', 'error']);
const QUEUE_STATUSES = new Set<QueueStatus>(['not_applicable', 'accepted', 'dropped']);
const IPC_STATUSES = new Set<IpcStatus>(['not_applicable', 'ok', 'timeout', 'error']);

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TraceValidationError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new TraceValidationError(`${label} must be a string`);
  return value;
}

function asNullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  return asString(value, label);
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TraceValidationError(`${label} must be a finite number`);
  }
  return value;
}

function asInt(value: unknown, label: string): number {
  const number = asNumber(value, label);
  if (!Number.isSafeInteger(number)) throw new TraceValidationError(`${label} must be an integer`);
  return number;
}

function asBool(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new TraceValidationError(`${label} must be a boolean`);
  return value;
}

function asEnum<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  const text = asString(value, label) as T;
  if (!allowed.has(text)) throw new TraceValidationError(`${label} has an unknown value: ${text}`);
  return text;
}

function parseConfig(value: unknown): RunConfig {
  const config = asRecord(value, 'run.config');
  return {
    period_ns: asInt(config.period_ns, 'config.period_ns'),
    deadline_ns: asInt(config.deadline_ns, 'config.deadline_ns'),
    jobs: asInt(config.jobs, 'config.jobs'),
    stall_job: asInt(config.stall_job, 'config.stall_job'),
    stall_ns: asInt(config.stall_ns, 'config.stall_ns'),
    timeout_ns: asInt(config.timeout_ns, 'config.timeout_ns'),
    queue_capacity: asInt(config.queue_capacity, 'config.queue_capacity'),
    work_ns: asInt(config.work_ns, 'config.work_ns'),
    service_ns: asInt(config.service_ns, 'config.service_ns'),
    handoff_ns: asInt(config.handoff_ns ?? 0, 'config.handoff_ns'),
    warmup: asInt(config.warmup, 'config.warmup'),
  };
}

function parseRun(value: Record<string, unknown>): RunRecord {
  const schema = asString(value.schema, 'run.schema');
  if (schema !== SCHEMA) {
    throw new TraceValidationError(`unsupported trace schema ${schema}; expected ${SCHEMA}`);
  }
  const scheduling = asRecord(value.scheduling, 'run.scheduling');
  return {
    type: 'run',
    schema,
    run_id: asString(value.run_id, 'run.run_id'),
    pair_id: asString(value.pair_id, 'run.pair_id'),
    mode: asEnum(value.mode, MODES, 'run.mode'),
    source: asEnum(value.source, SOURCES, 'run.source'),
    environment: asString(value.environment, 'run.environment'),
    qnx_version: asNullableString(value.qnx_version, 'run.qnx_version'),
    backend: (['auto', 'portable', 'qnx'].includes(asString(value.backend ?? 'unknown', 'run.backend'))
      ? asString(value.backend ?? 'unknown', 'run.backend')
      : 'unknown') as 'auto' | 'portable' | 'qnx' | 'unknown',
    target: (['unknown', 'qemu', 'hardware'].includes(asString(value.target ?? 'unknown', 'run.target'))
      ? asString(value.target ?? 'unknown', 'run.target')
      : 'unknown') as 'unknown' | 'qemu' | 'hardware',
    target_source: (['user-declared', 'detected'].includes(asString(value.target_source ?? 'unknown', 'run.target_source'))
      ? asString(value.target_source ?? 'unknown', 'run.target_source')
      : 'unknown') as 'user-declared' | 'detected' | 'unknown',
    toolchain: asString(value.toolchain, 'run.toolchain'),
    platform: asString(value.platform, 'run.platform'),
    clock: asString(value.clock, 'run.clock'),
    seed: asInt(value.seed, 'run.seed'),
    config: parseConfig(value.config),
    scheduling: {
      requested: asString(scheduling.requested, 'scheduling.requested'),
      observed: asString(scheduling.observed, 'scheduling.observed'),
      priority: asInt(scheduling.priority ?? -1, 'scheduling.priority'),
      note: asString(scheduling.note ?? '', 'scheduling.note'),
    },
    software_revision: asString(value.software_revision ?? 'unknown', 'run.software_revision'),
  };
}

function parseJob(value: Record<string, unknown>, line: number): JobRecord {
  const label = `line ${line} job`;
  const jobId = asInt(value.job_id, `${label}.job_id`);
  const planned = asInt(value.planned_release_ns, `${label}.planned_release_ns`);
  const start = asInt(value.actual_start_ns, `${label}.actual_start_ns`);
  const finish = asInt(value.finish_ns, `${label}.finish_ns`);
  const deadline = asInt(value.deadline_ns, `${label}.deadline_ns`);
  if (jobId < 0) throw new TraceValidationError(`${label}.job_id must be >= 0`);
  if (planned < 0 || start < 0 || finish < 0 || deadline < 0) {
    throw new TraceValidationError(`${label}: timestamps must be non-negative`);
  }
  if (finish > 0 && finish < start) {
    throw new TraceValidationError(`${label}: finish precedes start`);
  }
  return {
    type: 'job',
    job_id: jobId,
    planned_release_ns: planned,
    actual_start_ns: start,
    finish_ns: finish,
    deadline_ns: deadline,
    response_ns: asNumber(value.response_ns, `${label}.response_ns`),
    slack_ns: asNumber(value.slack_ns, `${label}.slack_ns`),
    ipc_start_ns: asInt(value.ipc_start_ns ?? 0, `${label}.ipc_start_ns`),
    ipc_return_ns: asInt(value.ipc_return_ns ?? 0, `${label}.ipc_return_ns`),
    preview_complete_ns: asInt(value.preview_complete_ns ?? 0, `${label}.preview_complete_ns`),
    preview_age_ns: asInt(value.preview_age_ns ?? 0, `${label}.preview_age_ns`),
    queue_depth: asInt(value.queue_depth ?? 0, `${label}.queue_depth`),
    request_id: asInt(value.request_id ?? -1, `${label}.request_id`),
    status: asEnum(value.status, JOB_STATUSES, `${label}.status`),
    queue_status: asEnum(value.queue_status ?? 'not_applicable', QUEUE_STATUSES, `${label}.queue_status`),
    ipc_status: asEnum(value.ipc_status ?? 'not_applicable', IPC_STATUSES, `${label}.ipc_status`),
    error_code: asInt(value.error_code ?? 0, `${label}.error_code`),
    measured: asBool(value.measured ?? true, `${label}.measured`),
  };
}

function parseService(value: Record<string, unknown>, line: number): ServiceRecord {
  const label = `line ${line} service`;
  return {
    type: 'service',
    job_id: asInt(value.job_id, `${label}.job_id`),
    request_id: asInt(value.request_id ?? -1, `${label}.request_id`),
    received_ns: asInt(value.received_ns, `${label}.received_ns`),
    delay_start_ns: asInt(value.delay_start_ns ?? 0, `${label}.delay_start_ns`),
    delay_end_ns: asInt(value.delay_end_ns ?? 0, `${label}.delay_end_ns`),
    reply_ns: asInt(value.reply_ns, `${label}.reply_ns`),
    outcome: asEnum(value.outcome ?? 'ok', IPC_STATUSES, `${label}.outcome`),
  };
}

function parseSummary(value: Record<string, unknown>): SummaryRecord {
  return {
    type: 'summary',
    scheduled: asInt(value.scheduled, 'summary.scheduled'),
    completed: asInt(value.completed, 'summary.completed'),
    late: asInt(value.late, 'summary.late'),
    skipped: asInt(value.skipped, 'summary.skipped'),
    unknown: asInt(value.unknown, 'summary.unknown'),
    timeouts: asInt(value.timeouts, 'summary.timeouts'),
    preview_drops: asInt(value.preview_drops, 'summary.preview_drops'),
    max_queue_depth: asInt(value.max_queue_depth, 'summary.max_queue_depth'),
    stall_triggered: asBool(value.stall_triggered, 'summary.stall_triggered'),
    measured: asInt(value.measured, 'summary.measured'),
    median_response_ns: asInt(value.median_response_ns, 'summary.median_response_ns'),
    p95_response_ns: asInt(value.p95_response_ns, 'summary.p95_response_ns'),
    p99_response_ns: asInt(value.p99_response_ns, 'summary.p99_response_ns'),
    max_response_ns: asInt(value.max_response_ns, 'summary.max_response_ns'),
    worst_slack_ns: asInt(value.worst_slack_ns, 'summary.worst_slack_ns'),
    longest_failure_run: asInt(value.longest_failure_run, 'summary.longest_failure_run'),
    experiment_status: asEnum(value.experiment_status, new Set(['complete', 'inconclusive'] as const), 'summary.experiment_status'),
  };
}

export function parseTrace(text: string, fileName: string | null = null): Trace {
  text = text.replace(/^\uFEFF/, '');
  const lines = text
    .split(/\r?\n/)
    .map((line, index) => ({ line, number: index + 1 }))
    .filter((entry) => entry.line.trim().length > 0);
  if (lines.length === 0) throw new TraceValidationError('The file is empty.');
  if (lines.length > 1_000_000) throw new TraceValidationError('Trace exceeds the 1,000,000-line import limit.');

  let run: RunRecord | null = null;
  const jobs: JobRecord[] = [];
  const services: ServiceRecord[] = [];
  let summary: SummaryRecord | null = null;
  const serviceIds = new Set<number>();
  let maxLine = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const { line, number: lineNumber } = lines[index] as { line: string; number: number };
    maxLine = lineNumber;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new TraceValidationError(`Line ${lineNumber}: invalid JSON.`);
    }
    const record = asRecord(parsed, `line ${lineNumber}`);
    const type = asString(record.type, `line ${lineNumber}.type`);
    if (type === 'run') {
      if (run) throw new TraceValidationError('Trace contains more than one run header.');
      run = parseRun(record);
    } else if (type === 'job') {
      if (!run) throw new TraceValidationError('Job records must follow the run header.');
      jobs.push(parseJob(record, lineNumber));
    } else if (type === 'service') {
      if (!run) throw new TraceValidationError('Service records must follow the run header.');
      const service = parseService(record, lineNumber);
      if (serviceIds.has(service.job_id)) {
        throw new TraceValidationError(`Duplicate service record for job ${service.job_id}.`);
      }
      if (service.reply_ns < service.received_ns) {
        throw new TraceValidationError(`Service reply precedes receive for job ${service.job_id}.`);
      }
      serviceIds.add(service.job_id);
      services.push(service);
    } else if (type === 'summary') {
      summary = parseSummary(record);
    } else {
      throw new TraceValidationError(`Line ${lineNumber}: unknown record type "${type}".`);
    }
  }

  if (!run) throw new TraceValidationError('Missing run header.');
  if (run.config.jobs > 200000) throw new TraceValidationError('Trace exceeds the 200,000-job limit.');
  if (jobs.length === 0) throw new TraceValidationError('Trace contains no job records.');
  if (jobs.length !== run.config.jobs) {
    throw new TraceValidationError(`Expected ${run.config.jobs} jobs, found ${jobs.length}.`);
  }

  const ids = new Set<number>();
  for (const job of jobs) {
    if (ids.has(job.job_id)) throw new TraceValidationError(`Duplicate job id ${job.job_id}.`);
    if (job.job_id >= jobs.length) throw new TraceValidationError(`Job id ${job.job_id} is outside the run range.`);
    ids.add(job.job_id);
  }
  jobs.sort((a, b) => a.job_id - b.job_id);
  services.sort((a, b) => a.job_id - b.job_id);

  const warnings: string[] = [];
  if (run.source === 'SYNTHETIC') {
    warnings.push('Synthetic trace: generated by the portable simulator, not measured on QNX.');
  }
  if (run.source.startsWith('QNX') && !run.qnx_version) {
    warnings.push('QNX source is declared but no QNX version was recorded.');
  }
  if (summary && summary.scheduled !== jobs.length) {
    warnings.push(`Summary scheduled=${summary.scheduled} differs from imported jobs=${jobs.length}.`);
  }
  if (summary && summary.experiment_status === 'inconclusive') {
    warnings.push('The configured service delay never reached the service; the experiment is inconclusive.');
  }

  return {
    run,
    jobs,
    services,
    summary,
    warnings,
    lineCount: maxLine,
    hash: null,
    fileName,
  };
}
