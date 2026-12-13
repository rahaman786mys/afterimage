import { useMemo, useState } from 'react';
import { Minus, Plus, Scan } from 'lucide-react';
import { formatNs } from '../analysis/metrics';
import type { JobRecord, Trace } from '../analysis/types';
import { Provenance } from '../components/ui';

interface Props {
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
  onSelect: (jobId: number) => void;
}

const LEFT = 104;
const WIDTH = 864;
const ROWS = [
  { key: 'sync', y: 72, height: 40, label: 'SYNC' },
  { key: 'queued', y: 144, height: 40, label: 'QUEUED' },
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function Timeline({ sync, queued, selectedJob, onSelect }: Props) {
  const jobs = sync.jobs.length;
  const [windowSize, setWindowSize] = useState(72);
  const center = selectedJob ?? Math.round(jobs * 0.4);
  const startIndex = clamp(center - Math.floor(windowSize / 2), 0, Math.max(0, jobs - windowSize));
  const endIndex = Math.min(jobs, startIndex + windowSize);
  const windowJobs = sync.jobs.slice(startIndex, endIndex);
  const startNs = (windowJobs[0]?.planned_release_ns ?? 0) - sync.run.config.period_ns;
  const endNs =
    (windowJobs[windowJobs.length - 1]?.planned_release_ns ?? startNs) +
    sync.run.config.period_ns * 2;
  const span = Math.max(1, endNs - startNs);

  const xOf = (ns: number) => LEFT + ((ns - startNs) / span) * WIDTH;
  const widthOf = (ns: number) => Math.max(1.6, (ns / span) * WIDTH);

  const serviceDelay = useMemo(
    () => sync.services.find((service) => service.delay_start_ns > 0) ?? null,
    [sync.services],
  );

  const selectedSync = selectedJob !== null ? sync.jobs[selectedJob] : undefined;
  const selectedQueued = selectedJob !== null ? queued.jobs[selectedJob] : undefined;

  const jobRect = (job: JobRecord) => {
    const x = xOf(job.planned_release_ns);
    const duration =
      job.status === 'skipped'
        ? 1.5
        : Math.max(1.5, (job.finish_ns || job.actual_start_ns + 1) - job.planned_release_ns);
    const w = Math.min(widthOf(duration), LEFT + WIDTH - x);
    const tone =
      job.status === 'late'
        ? 'late'
        : job.status === 'skipped'
          ? 'skipped'
          : job.status === 'unknown' || job.status === 'error'
            ? 'unknown'
            : 'ok';
    return { x, w: Math.max(w, 1.5), tone };
  };

  return (
    <section className="timeline panel" aria-labelledby="timeline-title">
      <header className="panel__head">
        <div>
          <span className="eyebrow">Trace alignment</span>
          <h2 id="timeline-title">Execution timeline</h2>
        </div>
        <div className="timeline__tools">
          <span className="mono timeline__range">
            {formatNs(startNs)} — {formatNs(endNs)}
          </span>
          <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => setWindowSize((v) => clamp(Math.round(v / 1.5), 24, jobs))}>
            <Plus size={15} />
          </button>
          <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => setWindowSize((v) => clamp(Math.round(v * 1.5), 24, jobs))}>
            <Minus size={15} />
          </button>
          <button type="button" className="button button--quiet" onClick={() => setWindowSize(jobs)}>
            <Scan size={14} /> Fit
          </button>
        </div>
      </header>

      <div className="timeline__canvas">
        <svg viewBox="0 0 1000 238" role="img" aria-label="Synchronous and queued job timeline around the selected job.">
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const x = LEFT + tick * WIDTH;
            return (
              <g key={tick}>
                <line x1={x} y1="44" x2={x} y2="206" className="timeline__grid" />
                <text x={x} y="30" className="timeline__tick" textAnchor={tick === 0 ? 'start' : tick === 1 ? 'end' : 'middle'}>
                  {(startNs / 1e9 + (span / 1e9) * tick).toFixed(2)}s
                </text>
              </g>
            );
          })}

          {serviceDelay && (
            <g>
              <rect
                x={xOf(serviceDelay.delay_start_ns)}
                y="52"
                width={Math.max(2, widthOf(serviceDelay.delay_end_ns - serviceDelay.delay_start_ns))}
                height="150"
                className="timeline__stall"
              />
              <text x={xOf(serviceDelay.delay_start_ns) + 6} y="62" className="timeline__stall-label">
                service stall {Math.round((serviceDelay.delay_end_ns - serviceDelay.delay_start_ns) / 1e6)} ms
              </text>
            </g>
          )}

          {ROWS.map((row) => {
            const trace = row.key === 'sync' ? sync : queued;
            return (
              <g key={row.key}>
                <text x="0" y={row.y + 18} className="timeline__row">
                  {row.label}
                </text>
                <text x="0" y={row.y + 33} className="timeline__row-sub">
                  {trace.run.mode === 'sync' ? 'blocks in MsgSend' : 'bounded handoff'}
                </text>
                <rect x={LEFT} y={row.y} width={WIDTH} height={row.height} className="timeline__track" rx="2" />
                {windowJobs.map((job) => {
                  const traceJob = trace.jobs[job.job_id];
                  if (!traceJob) return null;
                  const rect = jobRect(traceJob);
                  return (
                    <g key={`${row.key}-${job.job_id}`} onClick={() => onSelect(job.job_id)} className="timeline__job">
                      <title>
                        Job {job.job_id}: {traceJob.status}, response {formatNs(traceJob.response_ns)}
                      </title>
                      <rect
                        x={rect.x}
                        y={row.y + 8}
                        width={rect.w}
                        height={row.height - 16}
                        rx={rect.tone === 'skipped' ? 0 : 1.5}
                        className={`timeline__block timeline__block--${rect.tone}`}
                      />
                      {traceJob.queue_status === 'dropped' && (
                        <circle cx={rect.x + Math.max(2, rect.w / 2)} cy={row.y + 4} r="2.4" className="timeline__drop" />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {selectedJob !== null && (
            <g>
              <line
                x1={xOf((selectedSync?.planned_release_ns ?? 0))}
                y1="44"
                x2={xOf((selectedSync?.planned_release_ns ?? 0))}
                y2="206"
                className="timeline__cursor"
              />
              <text x={xOf((selectedSync?.planned_release_ns ?? 0)) + 5} y="220" className="timeline__cursor-label">
                JOB {String(selectedJob).padStart(3, '0')}
              </text>
            </g>
          )}
        </svg>
      </div>

      <div className="timeline__footer">
        <div className="timeline__selected">
          <span className="eyebrow">Selected</span>
          <strong>JOB {selectedJob !== null ? String(selectedJob).padStart(3, '0') : '—'}</strong>
          <span className="mono">
            sync {selectedSync ? formatNs(selectedSync.response_ns) : '—'} · queued{' '}
            {selectedQueued ? formatNs(selectedQueued.response_ns) : '—'}
          </span>
        </div>
        <div className="timeline__legend">
          <span><i className="key key--ok" /> on time</span>
          <span><i className="key key--late" /> late</span>
          <span><i className="key key--skipped" /> skipped</span>
          <span><i className="key key--drop" /> preview drop</span>
        </div>
        <div className="timeline__sources">
          <Provenance source={sync.run.source} compact />
          <Provenance source={queued.run.source} compact />
        </div>
      </div>
    </section>
  );
}

