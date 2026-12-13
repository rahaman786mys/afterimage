import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeMetrics } from '../src/analysis/metrics';
import { parseTrace, TraceValidationError } from '../src/analysis/parse';
import { protectCsvValue } from '../src/analysis/report';
import { sampleStroke } from '../src/analysis/stroke';
import type { JobRecord, Trace } from '../src/analysis/types';

function fixture(name: string): string {
  return readFileSync(new URL(`../public/fixtures/${name}`, import.meta.url), 'utf8');
}

function job(partial: Partial<JobRecord> & Pick<JobRecord, 'job_id'>): JobRecord {
  return {
    type: 'job',
    planned_release_ns: 0,
    actual_start_ns: 0,
    finish_ns: 0,
    deadline_ns: 8_000_000,
    response_ns: 0,
    slack_ns: 8_000_000,
    ipc_start_ns: 0,
    ipc_return_ns: 0,
    preview_complete_ns: 0,
    preview_age_ns: 0,
    queue_depth: 0,
    request_id: partial.job_id,
    status: 'on_time',
    queue_status: 'not_applicable',
    ipc_status: 'not_applicable',
    error_code: 0,
    measured: true,
    ...partial,
  };
}

function traceWith(jobs: JobRecord[]): Trace {
  return {
    run: {
      type: 'run',
      schema: 'afterimage.trace/v1',
      run_id: 'test',
      pair_id: 'test',
      mode: 'sync',
      source: 'SYNTHETIC',
      environment: 'test',
      qnx_version: null,
      backend: 'portable',
      target: 'unknown',
      target_source: 'unknown',
      toolchain: 'test',
      platform: 'test',
      clock: 'monotonic',
      seed: 1,
      config: {
        period_ns: 10_000_000,
        deadline_ns: 8_000_000,
        jobs: jobs.length,
        stall_job: 1,
        stall_ns: 0,
        timeout_ns: 250_000_000,
        queue_capacity: 4,
        work_ns: 2_000_000,
        service_ns: 1_000_000,
        handoff_ns: 50_000,
        warmup: 0,
      },
      scheduling: { requested: 'fixed', observed: 'modeled', priority: -1, note: 'test' },
      software_revision: 'test',
    },
    jobs,
    services: [],
    summary: null,
    warnings: [],
    lineCount: jobs.length + 1,
    hash: null,
    fileName: null,
  };
}

describe('trace parser', () => {
  it('imports the bundled synchronous fixture', () => {
    const trace = parseTrace(fixture('sync.ndjson'), 'sync.ndjson');
    expect(trace.jobs).toHaveLength(400);
    expect(trace.run.source).toBe('SYNTHETIC');
    expect(trace.jobs[160]?.status).toBe('late');
    expect(trace.jobs[161]?.status).toBe('skipped');
    expect(trace.warnings[0]).toContain('Synthetic trace');
  });

  it('rejects a wrong schema', () => {
    const line = fixture('sync.ndjson').split('\n')[0]?.replace('afterimage.trace/v1', 'other/v9');
    expect(() => parseTrace(line ?? '')).toThrow(TraceValidationError);
  });

  it('rejects duplicate job ids', () => {
    const lines = fixture('sync.ndjson').split('\n').filter(Boolean);
    const duplicate = lines[2];
    const text = [lines[0], lines[1], duplicate, duplicate].join('\n');
    expect(() => parseTrace(text)).toThrow(/Expected 400 jobs/);
  });
});

describe('metrics', () => {
  it('computes response, failure rate and percentiles from hand values', () => {
    const trace = traceWith([
      job({ job_id: 0, status: 'on_time', response_ns: 3_000_000, slack_ns: 5_000_000, finish_ns: 3_000_000 }),
      job({ job_id: 1, status: 'late', response_ns: 9_000_000, slack_ns: -1_000_000, finish_ns: 9_000_000 }),
      job({ job_id: 2, status: 'skipped', measured: false }),
      job({ job_id: 3, status: 'unknown', measured: false }),
    ]);
    const metrics = computeMetrics(trace);
    expect(metrics.measured).toBe(2);
    expect(metrics.late).toBe(1);
    expect(metrics.failureRate).toBe(0.5);
    expect(metrics.response.median).toBe(3_000_000);
    expect(metrics.response.p95).toBe(9_000_000);
    expect(metrics.worstSlack).toBe(-1_000_000);
  });

  it('computes the bundled pair', () => {
    const sync = parseTrace(fixture('sync.ndjson'));
    const queued = parseTrace(fixture('queued.ndjson'));
    const a = computeMetrics(sync);
    const b = computeMetrics(queued);
    expect(a.late).toBe(1);
    expect(a.skipped).toBe(8);
    expect(a.executed).toBe(392);
    expect(a.executedLatenessRate).toBeCloseTo(1 / 392, 8);
    expect(a.scheduledAffectedRate).toBeCloseTo(9 / 400, 8);
    expect(a.previewDropRate).toBeNull();
    expect(b.late).toBe(0);
    expect(b.previewDrops).toBe(4);
    expect(b.previewRequests).toBe(400);
    expect(b.previewDropRate).toBeCloseTo(4 / 400, 8);
    expect(b.maxQueueDepth).toBe(4);
  });

  it('returns unavailable rates for an empty trace', () => {
    const empty = traceWith([]);
    empty.run.config.jobs = 0;
    const metrics = computeMetrics(empty);
    expect(metrics.scheduled).toBe(0);
    expect(metrics.executedLatenessRate).toBeNull();
    expect(metrics.scheduledAffectedRate).toBeNull();
    expect(metrics.previewDropRate).toBeNull();
    expect(metrics.worstSlack).toBe(0);
  });

  it('does not count skipped releases as measured failures', () => {
    const trace = parseTrace(fixture('control-sync.ndjson'));
    const metrics = computeMetrics(trace);
    expect(metrics.late).toBe(0);
    expect(metrics.skipped).toBe(0);
    expect(metrics.failureRate).toBe(0);
  });
});

describe('stroke', () => {
  it('samples exactly 400 equal pieces', () => {
    const segments = sampleStroke(400);
    expect(segments).toHaveLength(400);
    const lengths = segments.map((segment) => Math.hypot(segment.end.x - segment.start.x, segment.end.y - segment.start.y));
    const min = Math.min(...lengths);
    const max = Math.max(...lengths);
    expect(min).toBeGreaterThan(0);
    expect(max / min).toBeLessThan(1.02);
  });
});

describe('csv safety', () => {
  it('prefixes formula-leading cells', () => {
    expect(protectCsvValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(protectCsvValue('+1')).toBe("'+1");
    expect(protectCsvValue('normal')).toBe('normal');
  });
});




