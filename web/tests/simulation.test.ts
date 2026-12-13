import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTrace } from '../src/analysis/parse';
import { simulate } from '../src/analysis/simulation';

function fixture(name: string): string {
  return readFileSync(new URL(`../public/fixtures/${name}`, import.meta.url), 'utf8');
}

function compare(name: string) {
  const native = parseTrace(fixture(name));
  const browser = simulate({
    ...native.run.config,
    mode: native.run.mode,
    pairId: native.run.pair_id,
    seed: native.run.seed,
  });
  expect(browser.jobs).toHaveLength(native.jobs.length);
  for (let i = 0; i < native.jobs.length; i += 1) {
    const a = native.jobs[i]!;
    const b = browser.jobs[i]!;
    expect(b.job_id).toBe(a.job_id);
    expect(b.planned_release_ns, `planned ${i}`).toBe(a.planned_release_ns);
    expect(b.finish_ns, `finish ${i}`).toBe(a.finish_ns);
    expect(b.status, `status ${i}`).toBe(a.status);
    expect(b.ipc_start_ns, `ipc start ${i}`).toBe(a.ipc_start_ns);
    expect(b.ipc_return_ns, `ipc return ${i}`).toBe(a.ipc_return_ns);
    expect(b.preview_complete_ns, `preview ${i}`).toBe(a.preview_complete_ns);
    expect(b.queue_status, `queue ${i}`).toBe(a.queue_status);
  }
  expect(browser.services.map((service) => [service.job_id, service.received_ns, service.delay_start_ns, service.delay_end_ns, service.reply_ns, service.outcome])).toEqual(
    native.services.map((service) => [service.job_id, service.received_ns, service.delay_start_ns, service.delay_end_ns, service.reply_ns, service.outcome]),
  );
}

describe('browser simulation equivalence', () => {
  it('matches the native sync fixture', () => compare('sync.ndjson'));
  it('matches the native queued fixture', () => compare('queued.ndjson'));
  it('matches the native timeout fixture', () => compare('timeout-sync.ndjson'));
  it('matches the native queue-pressure fixture', () => compare('pressure-queued.ndjson'));
});

