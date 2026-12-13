import { useMemo, useState } from 'react';
import { Filter } from 'lucide-react';
import { formatNs } from '../analysis/metrics';
import type { JobRecord, Trace } from '../analysis/types';
import { StatusPill } from '../components/ui';

interface Props {
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
  onSelect: (jobId: number) => void;
}

type FilterValue = 'all' | 'late' | 'skipped' | 'dropped';

export function EventTable({ sync, queued, selectedJob, onSelect }: Props) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    return sync.jobs.filter((job) => {
      const queuedJob = queued.jobs[job.job_id];
      if (filter === 'late' && job.status !== 'late') return false;
      if (filter === 'skipped' && job.status !== 'skipped') return false;
      if (filter === 'dropped' && queuedJob?.queue_status !== 'dropped') return false;
      if (query && !`${job.job_id} ${job.status} ${job.ipc_status} ${queuedJob?.queue_status ?? ''}`.includes(query.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [sync.jobs, queued.jobs, filter, query]);

  return (
    <section className="table-panel panel" aria-labelledby="events-title">
      <header className="panel__head">
        <div>
          <span className="eyebrow">Record-level evidence</span>
          <h2 id="events-title">Event table</h2>
        </div>
        <div className="table-panel__tools">
          <Filter size={14} aria-hidden="true" />
          <select value={filter} onChange={(event) => setFilter(event.target.value as FilterValue)} aria-label="Filter jobs">
            <option value="all">All jobs</option>
            <option value="late">Late only</option>
            <option value="skipped">Skipped only</option>
            <option value="dropped">Preview dropped</option>
          </select>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Job, status, IPC…"
            aria-label="Search jobs"
          />
          <span className="mono table-panel__count">{rows.length} / {sync.jobs.length}</span>
        </div>
      </header>

      <div className="table-panel__scroll">
        <table>
          <thead>
            <tr>
              <th>Job</th>
              <th>Release</th>
              <th>Sync response</th>
              <th>Sync slack</th>
              <th>Status</th>
              <th>Queue</th>
              <th>IPC</th>
              <th>Preview age</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 500).map((job: JobRecord) => {
              const queuedJob = queued.jobs[job.job_id];
              return (
                <tr
                  key={job.job_id}
                  className={selectedJob === job.job_id ? 'is-selected' : ''}
                  onClick={() => onSelect(job.job_id)}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(job.job_id);
                    }
                  }}
                >
                  <td className="mono">{String(job.job_id).padStart(3, '0')}</td>
                  <td className="mono">{formatNs(job.planned_release_ns)}</td>
                  <td className="mono">{formatNs(job.response_ns)}</td>
                  <td className={`mono ${job.slack_ns < 0 ? 'text-bad' : ''}`}>{formatNs(job.slack_ns)}</td>
                  <td><StatusPill status={job.status} /></td>
                  <td>{queuedJob?.queue_status === 'dropped' ? <StatusPill status="dropped" /> : queuedJob?.queue_status ?? '—'}</td>
                  <td className="mono">{job.ipc_status}</td>
                  <td className="mono">{queuedJob && queuedJob.preview_age_ns > 0 ? formatNs(queuedJob.preview_age_ns) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="table-panel__empty">No records match this filter.</p>}
        {rows.length > 500 && <p className="table-panel__empty">Showing the first 500 of {rows.length.toLocaleString()} matching records. Narrow the filter to inspect the rest.</p>}
      </div>
    </section>
  );
}
