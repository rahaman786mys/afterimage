import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { computeMetrics, formatNs } from '../analysis/metrics';
import { sampleStroke } from '../analysis/stroke';
import type { JobRecord, Trace } from '../analysis/types';
import { Provenance } from '../components/ui';

interface Props {
  trace: Trace;
  role: 'sync' | 'queued';
  title: string;
  selectedJob: number | null;
  onSelect: (jobId: number) => void;
  cursor?: number;
  compact?: boolean;
}

function statusLabel(job: JobRecord): string {
  if (job.status === 'on_time') return 'on time';
  if (job.status === 'late') return 'missed deadline';
  if (job.status === 'skipped') return 'release skipped';
  if (job.status === 'error') return 'IPC error';
  return 'unknown';
}

export function StrokeCanvas({
  trace,
  role,
  title,
  selectedJob,
  onSelect,
  cursor = Number.POSITIVE_INFINITY,
  compact = false,
}: Props) {
  const segments = useMemo(() => sampleStroke(trace.jobs.length), [trace.jobs.length]);
  const metrics = useMemo(() => computeMetrics(trace), [trace]);
  const [hover, setHover] = useState<number | null>(null);
  const selected = selectedJob !== null ? trace.jobs[selectedJob] : undefined;
  const hovered = hover !== null ? trace.jobs[hover] : undefined;

  return (
    <figure className={`stroke stroke--${role} ${compact ? 'stroke--compact' : ''}`}>
      <figcaption className="stroke__head">
        <div>
          <span className="eyebrow">{role === 'sync' ? 'Architecture A' : 'Architecture B'}</span>
          <h3>{title}</h3>
        </div>
        <Provenance source={trace.run.source} compact />
      </figcaption>

      <div className="stroke__canvas">
        <svg
          viewBox="0 0 1000 470"
          role="group"
          aria-label={`${title}: ${metrics.scheduled} scheduled jobs, ${metrics.late} missed deadlines, ${metrics.skipped} skipped releases, ${metrics.previewDrops} preview drops.`}
          onMouseLeave={() => setHover(null)}
        >
          <defs>
            <filter id={`glow-${role}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g opacity="0.08" aria-hidden="true">
            {segments.map((segment) => (
              <line
                key={`ghost-${segment.index}`}
                x1={segment.start.x}
                y1={segment.start.y}
                x2={segment.end.x}
                y2={segment.end.y}
                stroke="var(--text)"
                strokeWidth="2"
              />
            ))}
          </g>

          {segments.map((segment) => {
            const job = trace.jobs[segment.index];
            if (!job) return null;
            const revealed = segment.index < cursor;
            const isSelected = selectedJob === job.job_id;
            const isHovered = hover === job.job_id;
            const common = {
              onMouseEnter: () => setHover(job.job_id),
              onClick: () => onSelect(job.job_id),
            };
            const focusable = job.status !== 'on_time';
            const keyHandler = (event: KeyboardEvent) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(job.job_id);
              }
            };

            if (!revealed) return null;

            if (job.status === 'late') {
              const dx = Math.cos(segment.angle + Math.PI / 2);
              const dy = Math.sin(segment.angle + Math.PI / 2);
              return (
                <g
                  key={job.job_id}
                  className="segment segment--late"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>
                    Job {job.job_id}: missed deadline. Response {formatNs(job.response_ns)}, slack{' '}
                    {formatNs(job.slack_ns)}. Click to inspect.
                  </title>
                  <circle cx={segment.mid.x} cy={segment.mid.y} r={isSelected || isHovered ? 6 : 3.2} />
                  <line
                    x1={segment.mid.x - dx * 9}
                    y1={segment.mid.y - dy * 9}
                    x2={segment.mid.x + dx * 9}
                    y2={segment.mid.y + dy * 9}
                    strokeWidth={isSelected ? 2.6 : 1.8}
                  />
                  {isSelected && <circle className="segment__halo" cx={segment.mid.x} cy={segment.mid.y} r="15" />}
                </g>
              );
            }

            if (job.status === 'skipped') {
              return (
                <g
                  key={job.job_id}
                  className="segment segment--skipped"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>Job {job.job_id}: scheduled release skipped by the absolute-release policy.</title>
                  <line
                    x1={segment.start.x}
                    y1={segment.start.y}
                    x2={segment.end.x}
                    y2={segment.end.y}
                    strokeWidth={isSelected || isHovered ? 3 : 1.6}
                  />
                </g>
              );
            }

            if (job.status === 'unknown' || job.status === 'error') {
              return (
                <g
                  key={job.job_id}
                  className="segment segment--unknown"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>Job {job.job_id}: telemetry is incomplete or the request returned an error.</title>
                  <circle cx={segment.mid.x} cy={segment.mid.y} r={isSelected ? 5 : 2.4} />
                </g>
              );
            }

            return (
              <g
                key={job.job_id}
                className={`segment segment--ok ${isSelected ? 'segment--selected' : ''}`}
                {...common}
                role={focusable ? 'button' : undefined}
                tabIndex={focusable ? 0 : -1}
                onKeyDown={keyHandler}
              >
                <title>
                  Job {job.job_id}: on time. Response {formatNs(job.response_ns)}, slack{' '}
                  {formatNs(job.slack_ns)}.
                </title>
                <line
                  x1={segment.start.x}
                  y1={segment.start.y}
                  x2={segment.end.x}
                  y2={segment.end.y}
                  strokeWidth={isSelected || isHovered ? 3.6 : 2.2}
                  filter={isSelected ? `url(#glow-${role})` : undefined}
                />
              </g>
            );
          })}
        </svg>

        {(hovered || selected) && (
          <div className="stroke__hover" aria-live="polite">
            <span className="mono">JOB {String((hovered ?? selected)?.job_id).padStart(3, '0')}</span>
            <strong>{statusLabel((hovered ?? selected) as JobRecord)}</strong>
            <span>{formatNs((hovered ?? selected)?.response_ns ?? 0)} response</span>
          </div>
        )}
      </div>

      <div className="stroke__legend">
        <span><i className="key key--ok" /> on time</span>
        <span><i className="key key--late" /> missed deadline</span>
        <span><i className="key key--skipped" /> skipped</span>
        <span><i className="key key--unknown" /> unknown</span>
      </div>

      <div className="stroke__stats">
        <span><b>{metrics.late}</b> late</span>
        <span><b>{metrics.skipped}</b> skipped</span>
        <span><b>{metrics.previewDrops}</b> preview drops</span>
        <span><b>{formatNs(metrics.response.median)}</b> median</span>
      </div>
    </figure>
  );
}

export function StrokePair({
  sync,
  queued,
  selectedJob,
  onSelect,
  cursor,
  compact = false,
}: {
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
  onSelect: (jobId: number) => void;
  cursor?: number;
  compact?: boolean;
}) {
  return (
    <div className={`stroke-pair ${compact ? 'stroke-pair--compact' : ''}`}>
      <StrokeCanvas
        trace={sync}
        role="sync"
        title="Synchronous preview"
        selectedJob={selectedJob}
        onSelect={onSelect}
        cursor={cursor}
        compact={compact}
      />
      <StrokeCanvas
        trace={queued}
        role="queued"
        title="Bounded decoupling"
        selectedJob={selectedJob}
        onSelect={onSelect}
        cursor={cursor}
        compact={compact}
      />
    </div>
  );
}

