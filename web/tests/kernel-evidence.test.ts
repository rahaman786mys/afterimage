import { describe, expect, it } from 'vitest';
import kernelEvidence from '../src/data/kernel-evidence.json';

type KernelJob = {
  snd_ns: number;
  rec_ns: number;
  reply_ns: number;
  residual_ns: number;
  worker_before: string | null;
  worker_after: string | null;
  service_at_rec: string | null;
  service_at_reply: string | null;
};

const jobs = kernelEvidence.jobs as Record<string, KernelJob>;

describe('kernel evidence', () => {
  it('describes the captured QNX trace', () => {
    expect(kernelEvidence.source).toBe('QNX_QEMU');
    expect(kernelEvidence.runId).toBe('qnxqemu01-sync-1');
    expect(kernelEvidence.syncSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(kernelEvidence.kernel.version).toBe('2.8.0');
    expect(kernelEvidence.kernel.release).toBe('8.0.0');
    expect(kernelEvidence.kernel.cpus).toBe(2);
    expect(kernelEvidence.kernel.cyclesPerSec).toBeGreaterThan(1e9);
    expect(kernelEvidence.counts.thread).toBeGreaterThan(5000);
    expect(kernelEvidence.counts.comm).toBeGreaterThan(1400);
  });

  it('pairs every completed job with a kernel request triple', () => {
    expect(kernelEvidence.correlation.paired).toBe(392);
    expect(kernelEvidence.correlation.completedJobs).toBe(392);
    expect(Object.keys(jobs)).toHaveLength(392);
  });

  it('keeps the fitted offset residuals bounded', () => {
    expect(kernelEvidence.correlation.residual_ns.median).toBe(0);
    expect(Math.abs(kernelEvidence.correlation.residual_ns.p95)).toBeLessThan(50_000);
    expect(Math.abs(kernelEvidence.correlation.residual_ns.max)).toBeLessThan(100_000);
  });

  it('carries kernel thread states for every job', () => {
    for (const job of Object.values(jobs)) {
      expect(job.snd_ns).toBeGreaterThan(0);
      expect(job.reply_ns).toBeGreaterThanOrEqual(job.rec_ns);
      expect(job.worker_before).not.toBeNull();
      expect(job.worker_after).not.toBeNull();
      expect(job.service_at_rec).not.toBeNull();
      expect(job.service_at_reply).not.toBeNull();
      expect(['THRUNNING', 'THREADY', 'THRECEIVE', 'THREPLY', 'THNANOSLEEP']).toContain(job.service_at_reply);
    }
  });

  it('attributes each recorded state to the right role', () => {
    for (const job of Object.values(jobs)) {
      // The periodic worker is the caller: after MsgSend it blocks awaiting the reply.
      expect(job.worker_after).toBe('THREPLY');
      // The service is the receiver: it never waits on a reply of its own.
      expect(job.service_at_reply).not.toBe('THREPLY');
    }
  });
});
