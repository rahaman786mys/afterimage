import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/analysis/checks';
import { computeMetrics } from '../src/analysis/metrics';
import { parseTrace } from '../src/analysis/parse';

function evidence(name: string): string {
  return readFileSync(new URL(`../../evidence/qnx/${name}`, import.meta.url), 'utf8');
}

const sync = parseTrace(evidence('qemu-sync.ndjson'));
const queued = parseTrace(evidence('qemu-queued.ndjson'));

describe('QNX QEMU evidence', () => {
  it('parses as native QNX QEMU with the expected source and target', () => {
    expect(sync.run.source).toBe('QNX_QEMU');
    expect(queued.run.source).toBe('QNX_QEMU');
    expect(sync.run.backend).toBe('qnx');
    expect(sync.run.target).toBe('qemu');
    expect(sync.run.qnx_version).toBe('QNX 8.0');
    expect(sync.jobs).toHaveLength(400);
    expect(queued.jobs).toHaveLength(400);
  });

  it('preserves the QNX run outcomes', () => {
    const a = computeMetrics(sync);
    const b = computeMetrics(queued);
    expect(a.late).toBe(1);
    expect(a.skipped).toBe(8);
    expect(b.late).toBe(0);
    expect(b.previewDrops).toBe(4);
    expect(b.maxQueueDepth).toBe(4);
  });

  it('passes every independent check, including provenance', () => {
    const checks = runChecks(sync, queued);
    expect(checks.every((check) => check.status === 'PASS')).toBe(true);
    expect(checks.find((check) => check.id === 'provenance')?.status).toBe('PASS');
  });
});
