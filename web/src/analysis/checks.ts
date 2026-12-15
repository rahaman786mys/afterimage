import type { RunConfig, Trace } from './types';

export type CheckStatus = 'PASS' | 'FAIL' | 'INCONCLUSIVE' | 'NOT_EVALUATED';

export interface CheckResult {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  evidence: number[];
}

function sameConfig(a: RunConfig, b: RunConfig): boolean {
  return (
    a.period_ns === b.period_ns &&
    a.deadline_ns === b.deadline_ns &&
    a.jobs === b.jobs &&
    a.stall_job === b.stall_job &&
    a.stall_ns === b.stall_ns
  );
}

function samePair(sync: Trace, queued: Trace): boolean {
  return (
    sync.run.mode === 'sync' &&
    queued.run.mode === 'queued' &&
    sync.run.pair_id === queued.run.pair_id &&
    sync.run.source === queued.run.source &&
    sync.run.seed === queued.run.seed &&
    sameConfig(sync.run.config, queued.run.config)
  );
}

export function runChecks(sync: Trace, queued: Trace): CheckResult[] {
  const deadlineEvidence = [...sync.jobs, ...queued.jobs]
    .filter((job) => job.measured && job.status !== 'skipped' && job.status !== 'unknown')
    .filter((job) => {
      const response = job.finish_ns - job.planned_release_ns;
      const slack = job.deadline_ns - job.finish_ns;
      return (
        (job.response_ns !== response && job.finish_ns > 0) ||
        (job.slack_ns !== slack && job.finish_ns > 0) ||
        (job.status === 'late' && job.slack_ns >= 0) ||
        (job.status === 'on_time' && job.slack_ns < 0)
      );
    })
    .map((job) => job.job_id);

  const queueEvidence = queued.jobs
    .filter((job) => job.queue_depth > queued.run.config.queue_capacity)
    .map((job) => job.job_id);

  const droppedWithService = queued.jobs
    .filter((job) => job.queue_status === 'dropped')
    .filter((job) => queued.services.some((service) => service.job_id === job.job_id))
    .map((job) => job.job_id);

  const serviceTimes = [...sync.services, ...queued.services].filter((service) => service.reply_ns > 0);
  const badService = serviceTimes
    .filter((service) => service.reply_ns < service.received_ns)
    .map((service) => service.job_id);

  const expectedStall = sync.run.config.stall_ns > 0;
  const stallReached = [...sync.services, ...queued.services].some((service) => service.delay_start_ns > 0);
  const qnxSource = sync.run.source.startsWith('QNX') || queued.run.source.startsWith('QNX');
  const qnxVersion = sync.run.qnx_version ?? queued.run.qnx_version;
  const declaredTarget = sync.run.target !== 'unknown' || queued.run.target !== 'unknown';

  return [
    {
      id: 'deadline-arithmetic',
      label: 'Deadline arithmetic',
      status: deadlineEvidence.length === 0 ? 'PASS' : 'FAIL',
      detail:
        deadlineEvidence.length === 0
          ? 'Every measured job satisfies response = finish − release and slack = deadline − finish.'
          : `${deadlineEvidence.length} job(s) disagree with the recorded arithmetic.`,
      evidence: deadlineEvidence.slice(0, 12),
    },
    {
      id: 'queue-bound',
      label: 'Queue bound',
      status: queueEvidence.length === 0 ? 'PASS' : 'FAIL',
      detail:
        queueEvidence.length === 0
          ? `No queued job reports depth above capacity ${queued.run.config.queue_capacity}.`
          : `${queueEvidence.length} job(s) exceed the configured queue capacity.`,
      evidence: queueEvidence.slice(0, 12),
    },
    {
      id: 'drop-consistency',
      label: 'Drop consistency',
      status: droppedWithService.length === 0 ? 'PASS' : 'FAIL',
      detail:
        droppedWithService.length === 0
          ? 'No dropped preview also has a service record.'
          : `${droppedWithService.length} dropped preview(s) also reached the service.`,
      evidence: droppedWithService.slice(0, 12),
    },
    {
      id: 'service-order',
      label: 'Service timestamps',
      status: badService.length === 0 ? 'PASS' : 'FAIL',
      detail:
        badService.length === 0
          ? 'Every service reply timestamp follows its receive timestamp.'
          : `${badService.length} service record(s) reply before receive.`,
      evidence: badService.slice(0, 12),
    },
    {
      id: 'stall-reached',
      label: 'Controlled delay',
      status: !expectedStall ? 'NOT_EVALUATED' : stallReached ? 'PASS' : 'INCONCLUSIVE',
      detail: !expectedStall
        ? 'No service delay was configured for this pair.'
        : stallReached
          ? 'The configured service delay reached the service in at least one run.'
          : 'The configured delay never reached the service; treat the experiment as inconclusive.',
      evidence: [...new Set(
        [...sync.services, ...queued.services]
          .filter((service) => service.delay_start_ns > 0)
          .map((service) => service.job_id),
      )].slice(0, 12),
    },
    {
      id: 'pair-config',
      label: 'Pair configuration',
      status: samePair(sync, queued) ? 'PASS' : 'FAIL',
      detail: samePair(sync, queued)
        ? 'Pair ID, mode, source, period, deadline, jobs, stall and seed match.'
        : 'The two runs do not share the same pair ID, mode, source or configuration.',
      evidence: [],
    },
    {
      id: 'provenance',
      label: 'Kernel provenance',
      status: qnxSource && qnxVersion && declaredTarget ? 'PASS' : 'INCONCLUSIVE',
      detail:
        qnxSource && qnxVersion && declaredTarget
          ? `Trace declares ${qnxVersion} on ${sync.run.target}; review the raw capture before reuse.`
          : qnxSource && qnxVersion
            ? 'QNX source is declared, but the execution target is unknown.'
            : 'Synthetic/portable data cannot establish QNX kernel provenance.',
      evidence: [],
    },
  ];
}
