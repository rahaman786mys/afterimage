import type { JobRecord } from './types';

export type IncidentType =
  | 'IPC timeout'
  | 'IPC error'
  | 'Deadline violation'
  | 'Skipped release'
  | 'Preview drop'
  | 'Preview freshness'
  | 'On-time job';

export function classifyIncident(syncJob: JobRecord, queuedJob: JobRecord, deadlineNs: number): IncidentType {
  if (syncJob.ipc_status === 'timeout') return 'IPC timeout';
  if (syncJob.ipc_status === 'error' || syncJob.status === 'error') return 'IPC error';
  if (syncJob.status === 'late') return 'Deadline violation';
  if (syncJob.status === 'skipped') return 'Skipped release';
  if (queuedJob.queue_status === 'dropped') return 'Preview drop';
  if (queuedJob.preview_age_ns > deadlineNs) return 'Preview freshness';
  return 'On-time job';
}
