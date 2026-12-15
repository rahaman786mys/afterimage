import { ChevronLeft, ChevronRight, Link2, Terminal } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatNs } from '../analysis/metrics';
import { downloadFile } from '../analysis/report';
import { classifyIncident } from '../analysis/incident';
import type { JobRecord, ServiceRecord, Trace } from '../analysis/types';
import { StatusPill } from '../components/ui';
import kernelEvidence from '../data/kernel-evidence.json';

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

function kernelFor(sync: Trace, jobId: number | null): KernelJob | undefined {
  if (sync.run.source !== 'QNX_QEMU' || sync.hash !== kernelEvidence.syncSha256 || jobId === null) return undefined;
  return (kernelEvidence.jobs as Record<string, KernelJob>)[String(jobId)];
}

interface Props {
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
  onSelect: (jobId: number) => void;
}

function serviceFor(trace: Trace, jobId: number | null): ServiceRecord | undefined {
  if (jobId === null) return undefined;
  return trace.services.find((service) => service.job_id === jobId);
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="inspector__row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function explain(syncJob: JobRecord | undefined, queuedJob: JobRecord | undefined, syncService: ServiceRecord | undefined): string {
  if (!syncJob || !queuedJob) return 'Select a segment to inspect the paired records.';
  if (syncJob.status === 'late') {
    return `Observed: the synchronous worker finished ${formatNs(Math.abs(syncJob.slack_ns))} after its deadline. Its request overlapped a recorded service delay of ${syncService?.delay_start_ns ? formatNs(syncService.delay_end_ns - syncService.delay_start_ns) : 'unknown duration'}. Calculated: response ${formatNs(syncJob.response_ns)}, slack ${formatNs(syncJob.slack_ns)}. The queued worker completed this job in ${formatNs(queuedJob.response_ns)} because it performed a bounded handoff instead of waiting for the reply. ${
      queuedJob.queue_status === 'dropped'
        ? `The trade-off is visible in the queued run: this preview was dropped at queue depth ${queuedJob.queue_depth}.`
        : 'The queued preview was accepted; inspect preview age for the freshness cost.'
    }`;
  }
  if (syncJob.status === 'skipped') {
    return `Observed: this scheduled release was skipped because the previous synchronous request still held the worker. No catch-up burst was generated; the next future release starts normally. This is an overrun-policy decision, not a missing telemetry value.`;
  }
  if (syncJob.status === 'error') {
    return `Observed: the synchronous request returned an IPC error or timeout. The job record is present, but useful completion is not; inspect the raw IPC status before drawing conclusions.`;
  }
  return `Observed: both workers completed this job on time. The synchronous run paid ${formatNs(syncJob.response_ns)} of response time; the queued run paid ${formatNs(queuedJob.response_ns)} and ${
    queuedJob.queue_status === 'dropped' ? 'dropped the preview' : 'accepted the preview'
  }. The window is a normal control region, not an incident.`;
}

export function JobInspector({ sync, queued, selectedJob, onSelect }: Props) {
  const syncJob = selectedJob !== null ? sync.jobs[selectedJob] : undefined;
  const queuedJob = selectedJob !== null ? queued.jobs[selectedJob] : undefined;
  const syncService = serviceFor(sync, selectedJob);
  const queuedService = serviceFor(queued, selectedJob);
  const kernelJob = kernelFor(sync, selectedJob);
  const failures = sync.jobs.filter((job) => job.status === 'late' || job.status === 'skipped').map((job) => job.job_id);
  const index = selectedJob !== null ? failures.indexOf(selectedJob) : -1;

  const move = (direction: -1 | 1) => {
    if (failures.length === 0) return;
    const next = index === -1 ? (direction === 1 ? failures[0] : failures[failures.length - 1]) : failures[(index + direction + failures.length) % failures.length];
    if (next !== undefined) onSelect(next);
  };

  return (
    <aside className="inspector panel" aria-labelledby="inspector-title">
      <header className="panel__head">
        <div>
          <span className="eyebrow">Evidence inspector</span>
          <h2 id="inspector-title">
            JOB {selectedJob !== null ? String(selectedJob).padStart(3, '0') : '—'}
          </h2>
        </div>
        <div className="inspector__nav">
          <button
            type="button"
            className="icon-button"
            onClick={() => navigator.clipboard.writeText(window.location.href)}
            aria-label="Copy link to this selected job"
            title="Copy a link to this job and view"
          >
            <Link2 size={15} />
          </button>
          <button type="button" className="icon-button" onClick={() => move(-1)} aria-label="Previous failure">
            <ChevronLeft size={15} />
          </button>
          <button type="button" className="icon-button" onClick={() => move(1)} aria-label="Next failure">
            <ChevronRight size={15} />
          </button>
        </div>
      </header>

      {!syncJob || !queuedJob ? (
        <p className="inspector__empty">Select a stroke segment or timeline block to inspect the paired job records.</p>
      ) : (
        <>
          <div className="inspector__status">
            <div>
              <span className="eyebrow">Synchronous</span>
              <StatusPill status={syncJob.status} />
            </div>
            <div>
              <span className="eyebrow">Queued</span>
              <StatusPill status={queuedJob.status} />
            </div>
          </div>

          <dl className="inspector__grid">
            <Row label="Planned release" value={formatNs(syncJob.planned_release_ns)} />
            <Row label="Deadline" value={formatNs(syncJob.deadline_ns)} />
            <Row label="Sync response" value={formatNs(syncJob.response_ns)} />
            <Row label="Sync slack" value={<span className={syncJob.slack_ns < 0 ? 'text-bad' : 'text-good'}>{formatNs(syncJob.slack_ns)}</span>} />
            <Row label="Queued response" value={formatNs(queuedJob.response_ns)} />
            <Row label="Queued slack" value={<span className={queuedJob.slack_ns < 0 ? 'text-bad' : 'text-good'}>{formatNs(queuedJob.slack_ns)}</span>} />
            <Row label="IPC window" value={syncJob.ipc_return_ns > syncJob.ipc_start_ns ? formatNs(syncJob.ipc_return_ns - syncJob.ipc_start_ns) : 'not applicable'} />
            <Row label="Preview" value={queuedJob.queue_status === 'dropped' ? 'dropped' : queuedService?.reply_ns ? `complete at ${formatNs(queuedService.reply_ns)}` : queuedJob.preview_age_ns ? `age ${formatNs(queuedJob.preview_age_ns)}` : 'not recorded'} />
            <Row label="Queue depth" value={queuedJob.queue_status === 'dropped' ? `${queuedJob.queue_depth} (full)` : String(queuedJob.queue_depth)} />
            <Row label="Source" value={`${sync.run.source} / ${queued.run.source}`} />
            {kernelJob && (
              <>
                <Row
                  label="Kernel IPC"
                  value={`${formatNs(kernelJob.snd_ns)} → ${formatNs(kernelJob.rec_ns)} → ${formatNs(kernelJob.reply_ns)}`}
                />
                <Row
                  label="Kernel states"
                  value={`worker ${(kernelJob.worker_before ?? '?').replace(/^TH/, '')}→${(kernelJob.worker_after ?? '?').replace(/^TH/, '')} · service ${(kernelJob.service_at_reply ?? '?').replace(/^TH/, '')}`}
                />
                <Row
                  label="Kernel residual"
                  value={`${kernelJob.residual_ns >= 0 ? '+' : ''}${formatNs(kernelJob.residual_ns)} vs user clock`}
                />
              </>
            )}
          </dl>

          <div className="inspector__explain">
            <span className="eyebrow">Incident / {classifyIncident(syncJob, queuedJob, sync.run.config.deadline_ns)}</span>
            <div className="inspector__classes">
              <div><b>OBSERVED</b><p>Sync finish {formatNs(syncJob.finish_ns)}, response {formatNs(syncJob.response_ns)}, slack {formatNs(syncJob.slack_ns)}; queued status {queuedJob.status}.</p></div>
              <div><b>CONFIGURED</b><p>Deadline {formatNs(sync.run.config.deadline_ns)}, service delay {formatNs(syncService?.delay_end_ns && syncService.delay_start_ns ? syncService.delay_end_ns - syncService.delay_start_ns : 0)}, queue capacity {sync.run.config.queue_capacity}.</p></div>
              <div><b>INFERRED</b><p>{syncJob.status === 'late' ? 'The recorded IPC interval overlaps the configured service delay; that is a contributing condition, not a sole root cause.' : queuedJob.queue_status === 'dropped' ? 'The bounded handoff preserved worker timing by dropping this preview request.' : 'No causal claim is made beyond the recorded fields.'}</p></div>
              <div><b>UNKNOWN</b><p>{kernelJob ? 'The captured kernel trace carries this request\'s SND/REC/REPLY ordering and thread states; causal scheduling claims beyond those recorded states are not made.' : 'No verified kernel thread state is present in a synthetic trace. Scheduling policy is recorded as ' + sync.run.scheduling.observed + '.'}</p></div>
              <div><b>RECOMMENDED</b><p>{syncJob.status === 'late' ? 'Compare the queued run and test whether its preview loss is acceptable for this product requirement.' : 'Exercise queue capacity and preview-age requirements before adopting this configuration.'}</p></div>
            </div>
            <p className="inspector__caveat">
              {kernelJob
                ? 'Observed and calculated values come from the records above. The kernel states are recorded evidence, but a possible interpretation is not proof of kernel causation.'
                : 'Observed and calculated values come from the records above. A possible interpretation is not proof of kernel causation; no kernel scheduling states are present in a synthetic trace.'}
            </p>
          </div>

          <div className="inspector__actions">
            <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-incident-${syncJob.job_id}.json`, JSON.stringify({ job: syncJob, service: syncService ?? null, paired: queuedJob }, null, 2), 'application/json')}>Export incident</button>
            <button type="button" className="button button--quiet" onClick={() => navigator.clipboard.writeText(explain(syncJob, queuedJob, syncService))}>Copy summary</button>
          </div>

          <details className="inspector__raw">
            <summary><Terminal size={14} /> Raw records</summary>
            <pre>{JSON.stringify({ sync: syncJob, sync_service: syncService ?? null, queued: queuedJob, queued_service: queuedService ?? null }, null, 2)}</pre>
          </details>
        </>
      )}
    </aside>
  );
}
