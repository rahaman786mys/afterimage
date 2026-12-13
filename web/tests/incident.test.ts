import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { classifyIncident } from '../src/analysis/incident';
import { parseTrace } from '../src/analysis/parse';
import type { JobRecord } from '../src/analysis/types';

function fixture(name: string): string {
  return readFileSync(new URL(`../public/fixtures/${name}`, import.meta.url), 'utf8');
}

const sync = parseTrace(fixture('sync.ndjson'));
const queued = parseTrace(fixture('queued.ndjson'));
const timeout = parseTrace(fixture('timeout-sync.ndjson'));

function job(trace: typeof sync, id: number): JobRecord {
  return trace.jobs[id]!;
}

describe('incident classification', () => {
  it('classifies deadline, skip, drop, timeout and healthy categories', () => {
    expect(classifyIncident(job(sync, 160), job(queued, 160), sync.run.config.deadline_ns)).toBe('Deadline violation');
    expect(classifyIncident(job(sync, 161), job(queued, 161), sync.run.config.deadline_ns)).toBe('Skipped release');
    const dropped = queued.jobs.find((item) => item.queue_status === 'dropped')!;
    const healthyAtDrop = { ...job(sync, dropped.job_id), status: 'on_time' as const, ipc_status: 'ok' as const };
    expect(classifyIncident(healthyAtDrop, dropped, sync.run.config.deadline_ns)).toBe('Preview drop');
    expect(classifyIncident(job(sync, 0), job(queued, 0), sync.run.config.deadline_ns)).toBe('On-time job');
    expect(classifyIncident(job(timeout, 160), job(queued, 160), timeout.run.config.deadline_ns)).toBe('IPC timeout');
  });

  it('classifies missing/error and preview freshness without inventing a cause', () => {
    const healthy = job(sync, 0);
    const error = { ...healthy, status: 'error' as const, ipc_status: 'error' as const };
    const fresh = { ...job(queued, 0), preview_age_ns: 25_000_000 };
    expect(classifyIncident(error, job(queued, 0), 8_000_000)).toBe('IPC error');
    expect(classifyIncident(healthy, fresh, 8_000_000)).toBe('Preview freshness');
  });
});
