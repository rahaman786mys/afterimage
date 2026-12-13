import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/analysis/checks';
import { parseTrace } from '../src/analysis/parse';

function fixture(name: string): string {
  return readFileSync(new URL(`../public/fixtures/${name}`, import.meta.url), 'utf8');
}

describe('independent trace checks', () => {
  it('passes the bundled pair and marks kernel provenance inconclusive', () => {
    const sync = parseTrace(fixture('sync.ndjson'));
    const queued = parseTrace(fixture('queued.ndjson'));
    const checks = runChecks(sync, queued);
    const byId = new Map(checks.map((check) => [check.id, check]));
    expect(byId.get('deadline-arithmetic')?.status).toBe('PASS');
    expect(byId.get('queue-bound')?.status).toBe('PASS');
    expect(byId.get('drop-consistency')?.status).toBe('PASS');
    expect(byId.get('service-order')?.status).toBe('PASS');
    expect(byId.get('stall-reached')?.status).toBe('PASS');
    expect(byId.get('pair-config')?.status).toBe('PASS');
    expect(byId.get('provenance')?.status).toBe('INCONCLUSIVE');
  });

  it('flags a queue depth above capacity', () => {
    const sync = parseTrace(fixture('sync.ndjson'));
    const queued = parseTrace(fixture('queued.ndjson'));
    const mutated = {
      ...queued,
      jobs: queued.jobs.map((job) => (job.job_id === 5 ? { ...job, queue_depth: 999 } : job)),
    };
    const checks = runChecks(sync, mutated);
    const queue = checks.find((check) => check.id === 'queue-bound');
    expect(queue?.status).toBe('FAIL');
    expect(queue?.evidence).toContain(5);
  });

  it('marks the no-delay control as not evaluated', () => {
    const sync = parseTrace(fixture('control-sync.ndjson'));
    const queued = parseTrace(fixture('control-queued.ndjson'));
    const checks = runChecks(sync, queued);
    expect(checks.find((check) => check.id === 'stall-reached')?.status).toBe('NOT_EVALUATED');
  });
});
