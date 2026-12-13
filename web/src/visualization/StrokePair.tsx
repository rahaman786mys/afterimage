import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { computeMetrics, formatNs } from '../analysis/metrics';
import { sampleStroke } from '../analysis/stroke';
import type { JobRecord, JobStatus, Trace } from '../analysis/types';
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

interface Bucket {
  start: number;
  end: number;
  status: JobStatus;
  focus: number;
  count: number;
  late: number;
  skipped: number;
  drops: number;
}

const MAX_VISUAL_SEGMENTS = 1200;

function statusRank(status: JobStatus): number {
  if (status === 'late') return 5;
  if (status === 'error') return 4;
  if (status === 'skipped') return 3;
  if (status === 'unknown') return 2;
  return 1;
}

function makeBuckets(trace: Trace): Bucket[] {
  const jobs = trace.jobs;
  if (jobs.length <= MAX_VISUAL_SEGMENTS) {
    return jobs.map((job) => ({
      start: job.job_id,
      end: job.job_id + 1,
      status: job.status,
      focus: job.job_id,
      count: 1,
      late: job.status === 'late' ? 1 : 0,
      skipped: job.status === 'skipped' ? 1 : 0,
      drops: job.queue_status === 'dropped' ? 1 : 0,
    }));
  }

  const total = MAX_VISUAL_SEGMENTS;
  const per = jobs.length / total;
  const buckets: Bucket[] = [];
  for (let index = 0; index < total; index += 1) {
    const start = Math.floor(index * per);
    const end = Math.max(start + 1, Math.floor((index + 1) * per));
    const slice = jobs.slice(start, end);
    let status: JobStatus = 'on_time';
    let focus = start;
    let late = 0;
    let skipped = 0;
    let drops = 0;
    let foundFocus = false;
    for (const job of slice) {
      if (statusRank(job.status) > statusRank(status)) status = job.status;
      if (job.status === 'late') late += 1;
      if (job.status === 'skipped') skipped += 1;
      if (job.queue_status === 'dropped') drops += 1;
      if (!foundFocus && (job.status === 'late' || job.status === 'error' || job.status === 'skipped')) {
        focus = job.job_id;
        foundFocus = true;
      }
    }
    buckets.push({ start, end, status, focus, count: slice.length, late, skipped, drops });
  }
  return buckets;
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
  const buckets = useMemo(() => makeBuckets(trace), [trace]);
  const segments = useMemo(() => sampleStroke(Math.max(1, buckets.length)), [buckets.length]);
  const metrics = useMemo(() => computeMetrics(trace), [trace]);
  const [hover, setHover] = useState<number | null>(null);
  const selected = selectedJob !== null ? trace.jobs[selectedJob] : undefined;
  const hoveredBucket = hover !== null ? buckets[hover] : undefined;
  const hovered = hoveredBucket ? trace.jobs[hoveredBucket.focus] : undefined;
  const displayed = hovered ?? selected;
  const downsampled = buckets.length < trace.jobs.length;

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
            const bucket = buckets[segment.index];
            if (!bucket) return null;
            const job = trace.jobs[bucket.focus];
            if (!job) return null;
            const revealed = downsampled ? bucket.start < cursor : segment.index < cursor;
            const isSelected = selectedJob !== null && selectedJob >= bucket.start && selectedJob < bucket.end;
            const isHovered = hover === segment.index;
            const focusable = bucket.status !== 'on_time';
            const range = bucket.count === 1 ? `Job ${bucket.focus}` : `Jobs ${bucket.start}–${bucket.end - 1}`;
            const counts =
              bucket.count === 1
                ? ''
                : ` (${bucket.count} releases; ${bucket.late} late, ${bucket.skipped} skipped, ${bucket.drops} preview drops)`;
            const common = {
              onMouseEnter: () => setHover(segment.index),
              onClick: () => onSelect(bucket.focus),
            };
            const keyHandler = (event: KeyboardEvent) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(bucket.focus);
              }
            };

            if (!revealed) return null;

            if (bucket.status === 'late') {
              const dx = Math.cos(segment.angle + Math.PI / 2);
              const dy = Math.sin(segment.angle + Math.PI / 2);
              return (
                <g
                  key={bucket.start}
                  className="segment segment--late"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>
                    {range}: missed deadline{counts}. Response {formatNs(job.response_ns)}, slack{' '}
                    {formatNs(job.slack_ns)}. Click to inspect the first affected job.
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

            if (bucket.status === 'skipped') {
              return (
                <g
                  key={bucket.start}
                  className="segment segment--skipped"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>{range}: scheduled release skipped by the absolute-release policy{counts}.</title>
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

            if (bucket.status === 'unknown' || bucket.status === 'error') {
              return (
                <g
                  key={bucket.start}
                  className="segment segment--unknown"
                  {...common}
                  role={focusable ? 'button' : undefined}
                  tabIndex={focusable ? 0 : -1}
                  onKeyDown={keyHandler}
                >
                  <title>{range}: telemetry is incomplete or the request returned an error{counts}.</title>
                  <circle cx={segment.mid.x} cy={segment.mid.y} r={isSelected ? 5 : 2.4} />
                </g>
              );
            }

            return (
              <g
                key={bucket.start}
                className={`segment segment--ok ${isSelected ? 'segment--selected' : ''}`}
                {...common}
                role={focusable ? 'button' : undefined}
                tabIndex={focusable ? 0 : -1}
                onKeyDown={keyHandler}
              >
                <title>
                  {range}: on time. Response {formatNs(job.response_ns)}, slack {formatNs(job.slack_ns)}.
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

        {displayed && (
          <div className="stroke__hover" aria-live="polite">
            <span className="mono">JOB {String(displayed.job_id).padStart(3, '0')}</span>
            <strong>{statusLabel(displayed)}</strong>
            <span>{formatNs(displayed.response_ns)} response</span>
          </div>
        )}
      </div>

      <div className="stroke__legend">
        <span><i className="key key--ok" /> on time</span>
        <span><i className="key key--late" /> missed deadline</span>
        <span><i className="key key--skipped" /> skipped</span>
        <span><i className="key key--unknown" /> unknown</span>
      </div>

      {downsampled && (
        <p className="stroke__downsample">
          Visual downsampling: {trace.jobs.length.toLocaleString()} jobs → {buckets.length.toLocaleString()} segments.
          A marked range is a real failure range; click it to inspect the first affected job. Raw records remain in the
          event table.
        </p>
      )}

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
