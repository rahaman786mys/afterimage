import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTrace } from '../src/analysis/parse';
import { evaluatePolicy, parsePolicy } from '../src/analysis/policy';

function fixture(name: string): string {
  return readFileSync(new URL(`../public/fixtures/${name}`, import.meta.url), 'utf8');
}

const realtime = {
  maxLateJobs: 0,
  maxSkippedReleases: 0,
  maxPreviewDrops: 5,
  maxPreviewAgeMs: 100,
  minSlackMs: 1,
  maxTimeouts: 0,
  requireCompleteTrace: true,
  requireSource: 'SYNTHETIC' as const,
};

describe('timing policy', () => {
  it('passes the queued demo against the realtime policy', () => {
    const report = evaluatePolicy(parseTrace(fixture('queued.ndjson')), parsePolicy(realtime));
    expect(report.result).toBe('PASS');
    expect(report.checks.every((check) => check.status === 'PASS')).toBe(true);
  });

  it('fails the synchronous demo on late and skipped checks', () => {
    const report = evaluatePolicy(parseTrace(fixture('sync.ndjson')), parsePolicy(realtime));
    expect(report.result).toBe('FAIL');
    expect(report.checks.find((check) => check.id === 'late')?.status).toBe('FAIL');
    expect(report.checks.find((check) => check.id === 'skipped')?.status).toBe('FAIL');
  });

  it('is inconclusive when QNX provenance is required but absent', () => {
    const report = evaluatePolicy(parseTrace(fixture('queued.ndjson')), parsePolicy({ requireSource: 'QNX' }));
    expect(report.result).toBe('INCONCLUSIVE');
    expect(report.checks[0]?.status).toBe('INCONCLUSIVE');

    const syncTrace = parseTrace(fixture('sync.ndjson'));
    const noPreviewEvidence = evaluatePolicy(syncTrace, parsePolicy({ maxPreviewDrops: 0 }));
    expect(noPreviewEvidence.result).toBe('INCONCLUSIVE');
    expect(noPreviewEvidence.checks.find((check) => check.id === 'drops')?.status).toBe('INCONCLUSIVE');

    const unknown = {
      ...syncTrace,
      jobs: syncTrace.jobs.map((job) => ({
        ...job,
        status: 'unknown' as const,
        measured: false,
        finish_ns: 0,
        ipc_status: 'not_applicable' as const,
      })),
      services: [],
      summary: null,
    } as typeof syncTrace;
    const noObservations = evaluatePolicy(unknown, parsePolicy({ maxLateJobs: 0 }));
    expect(noObservations.result).toBe('INCONCLUSIVE');
    expect(noObservations.checks.find((check) => check.id === 'experiment')?.status).toBe('INCONCLUSIVE');
  });

  it('rejects unknown policy fields and empty policies', () => {
    expect(() => parsePolicy({ maxLateJobs: 0, mystery: 1 })).toThrow(/unknown policy field/);
    expect(() => parsePolicy({})).toThrow(/at least one threshold/);
    expect(() => parsePolicy({ maxLateJobs: -1 })).toThrow(/non-negative/);
    expect(() => parsePolicy({ requireSource: 'QEMU' })).toThrow(/SYNTHETIC or QNX/);
  });
});
