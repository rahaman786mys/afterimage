export const SCHEMA = 'afterimage.trace/v1';

export type Source = 'SYNTHETIC' | 'PORTABLE_HOST' | 'QNX_QEMU' | 'QNX_HARDWARE' | 'QNX_UNKNOWN';
export type Mode = 'sync' | 'queued';
export type JobStatus = 'on_time' | 'late' | 'skipped' | 'unknown' | 'error';
export type QueueStatus = 'not_applicable' | 'accepted' | 'dropped';
export type IpcStatus = 'not_applicable' | 'ok' | 'timeout' | 'error';

export interface RunConfig {
  period_ns: number;
  deadline_ns: number;
  jobs: number;
  stall_job: number;
  stall_ns: number;
  timeout_ns: number;
  queue_capacity: number;
  work_ns: number;
  service_ns: number;
  handoff_ns: number;
  warmup: number;
}

export interface RunRecord {
  type: 'run';
  schema: string;
  run_id: string;
  pair_id: string;
  mode: Mode;
  source: Source;
  environment: string;
  qnx_version: string | null;
  backend: 'auto' | 'portable' | 'qnx' | 'unknown';
  target: 'unknown' | 'qemu' | 'hardware';
  target_source: 'user-declared' | 'detected' | 'unknown';
  toolchain: string;
  platform: string;
  clock: string;
  seed: number;
  config: RunConfig;
  scheduling: {
    requested: string;
    observed: string;
    priority: number;
    note: string;
  };
  software_revision: string;
}

export interface JobRecord {
  type: 'job';
  job_id: number;
  planned_release_ns: number;
  actual_start_ns: number;
  finish_ns: number;
  deadline_ns: number;
  response_ns: number;
  slack_ns: number;
  ipc_start_ns: number;
  ipc_return_ns: number;
  preview_complete_ns: number;
  preview_age_ns: number;
  queue_depth: number;
  request_id: number;
  status: JobStatus;
  queue_status: QueueStatus;
  ipc_status: IpcStatus;
  error_code: number;
  measured: boolean;
}

export interface ServiceRecord {
  type: 'service';
  job_id: number;
  request_id: number;
  received_ns: number;
  delay_start_ns: number;
  delay_end_ns: number;
  reply_ns: number;
  outcome: IpcStatus;
}

export interface SummaryRecord {
  type: 'summary';
  scheduled: number;
  completed: number;
  late: number;
  skipped: number;
  unknown: number;
  timeouts: number;
  preview_drops: number;
  max_queue_depth: number;
  stall_triggered: boolean;
  measured: number;
  median_response_ns: number;
  p95_response_ns: number;
  p99_response_ns: number;
  max_response_ns: number;
  worst_slack_ns: number;
  longest_failure_run: number;
  experiment_status: 'complete' | 'inconclusive';
}

export interface Trace {
  run: RunRecord;
  jobs: JobRecord[];
  services: ServiceRecord[];
  summary: SummaryRecord | null;
  warnings: string[];
  lineCount: number;
  hash: string | null;
  fileName: string | null;
}

export interface Distribution {
  count: number;
  min: number;
  median: number;
  p95: number;
  p99: number;
  max: number;
}

export interface RunMetrics {
  scheduled: number;
  measured: number;
  completed: number;
  executed: number;
  executedLatenessRate: number | null;
  scheduledAffectedRate: number | null;
  onTime: number;
  late: number;
  skipped: number;
  unknown: number;
  timeouts: number;
  previewRequests: number;
  previewDrops: number;
  previewDropRate: number | null;
  maxQueueDepth: number;
  /** Executed-job lateness. Kept as a compatibility alias for older reports. */
  failureRate: number | null;
  response: Distribution;
  previewAge: Distribution;
  ipcWait: Distribution;
  worstSlack: number;
  longestFailureRun: number;
  stallTriggered: boolean;
  experimentStatus: 'complete' | 'inconclusive';
}
