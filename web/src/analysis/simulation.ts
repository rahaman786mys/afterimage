import type {
  JobRecord,
  JobStatus,
  RunConfig,
  RunRecord,
  ServiceRecord,
  Trace,
} from '../analysis/types';

export interface SimulationConfig extends RunConfig {
  mode: 'sync' | 'queued';
  pairId: string;
  seed: number;
}

interface Job {
  id: number;
  planned: number;
  deadline: number;
  remainingCpu: number;
  consumed: number;
  nextCall: number;
  blocked: boolean;
  complete: boolean;
  started: boolean;
  finish: number;
  status: JobStatus;
  ipcStart: number;
  ipcReturn: number;
  previewComplete: number;
  previewAge: number;
  queueDepth: number;
  queueStatus: 'not_applicable' | 'accepted' | 'dropped';
  ipcStatus: 'not_applicable' | 'ok' | 'timeout' | 'error';
  measured: boolean;
}

interface Service {
  jobId: number;
  received: number;
  delayStart: number;
  delayEnd: number;
  reply: number;
  outcome: 'ok' | 'timeout' | 'error';
}


const TRANSIT_NS = 20_000;

function emptyJob(id: number, planned: number, config: SimulationConfig): Job {
  return {
    id,
    planned,
    deadline: planned + config.deadline_ns,
    remainingCpu: config.work_ns,
    consumed: 0,
    nextCall: 0,
    blocked: false,
    complete: false,
    started: false,
    finish: 0,
    status: 'unknown',
    ipcStart: 0,
    ipcReturn: 0,
    previewComplete: 0,
    previewAge: 0,
    queueDepth: 0,
    queueStatus: 'not_applicable',
    ipcStatus: 'not_applicable',
    measured: false,
  };
}

function serviceFromConfig(config: SimulationConfig, jobId: number, send: number): Service {
  const received = send + TRANSIT_NS;
  const delayStart = config.stall_ns > 0 && jobId === config.stall_job ? received : 0;
  const delayEnd = delayStart ? delayStart + config.stall_ns : 0;
  const reply = (delayEnd || received) + config.service_ns;
  return { jobId, received, delayStart, delayEnd, reply, outcome: 'ok' };
}

function toRecord(job: Job): JobRecord {
  return {
    type: 'job',
    job_id: job.id,
    planned_release_ns: job.planned,
    actual_start_ns: job.planned,
    finish_ns: job.finish,
    deadline_ns: job.deadline,
    response_ns: job.finish > 0 ? job.finish - job.planned : 0,
    slack_ns: job.finish > 0 ? job.deadline - job.finish : 0,
    ipc_start_ns: job.ipcStart,
    ipc_return_ns: job.ipcReturn,
    preview_complete_ns: job.previewComplete,
    preview_age_ns: job.previewAge,
    queue_depth: job.queueDepth,
    request_id: job.id,
    status: job.status,
    queue_status: job.queueStatus,
    ipc_status: job.ipcStatus,
    error_code: 0,
    measured: job.measured,
  };
}

function toService(service: Service): ServiceRecord {
  return {
    type: 'service',
    job_id: service.jobId,
    request_id: service.jobId,
    received_ns: service.received,
    delay_start_ns: service.delayStart,
    delay_end_ns: service.delayEnd,
    reply_ns: service.reply,
    outcome: service.outcome,
  };
}

function runRecord(config: SimulationConfig): RunRecord {
  return {
    type: 'run',
    schema: 'afterimage.trace/v1',
    run_id: `browser-${config.mode}-${config.seed}`,
    pair_id: config.pairId,
    mode: config.mode,
    source: 'SYNTHETIC',
    environment: 'browser-simulation',
    qnx_version: null,
    backend: 'auto',
    target: 'unknown',
    target_source: 'unknown',
    toolchain: 'TypeScript browser model',
    platform: 'Browser',
    clock: 'virtual-monotonic-ns',
    seed: config.seed,
    config: {
      period_ns: config.period_ns,
      deadline_ns: config.deadline_ns,
      jobs: config.jobs,
      stall_job: config.stall_job,
      stall_ns: config.stall_ns,
      timeout_ns: config.timeout_ns,
      queue_capacity: config.queue_capacity,
      work_ns: config.work_ns,
      service_ns: config.service_ns,
      handoff_ns: config.handoff_ns,
      warmup: config.warmup,
    },
    scheduling: {
      requested: 'fixed-priority',
      observed: 'modeled',
      priority: -1,
      note: 'browser simulation; not a kernel observation',
    },
    software_revision: 'browser-simulation',
  };
}

function makeTrace(config: SimulationConfig, jobs: Job[], services: Service[]): Trace {
  return {
    run: runRecord(config),
    jobs: jobs.map(toRecord),
    services: services.map(toService).sort((a, b) => a.job_id - b.job_id),
    summary: null,
    warnings: ['Interactive browser simulation; deterministic model, not QNX evidence.'],
    lineCount: jobs.length + services.length + 1,
    hash: null,
    fileName: null,
  };
}

export function simulate(config: SimulationConfig): Trace {
  if (config.mode === 'sync') return simulateSync(config);
  return simulateQueued(config);
}

function simulateSync(config: SimulationConfig): Trace {
  const jobs: Job[] = [];
  const services: Service[] = [];
  let nextFree = 0;

  for (let id = 0; id < config.jobs; id += 1) {
    const planned = id * config.period_ns;
    const job = emptyJob(id, planned, config);
    jobs.push(job);
    if (planned < nextFree) {
      job.status = 'skipped';
      job.measured = false;
      continue;
    }

    job.measured = id >= config.warmup;
    job.ipcStart = planned + config.work_ns;
    const service = serviceFromConfig(config, id, job.ipcStart);
    const elapsed = service.reply - job.ipcStart;
    if (elapsed > config.timeout_ns) {
      service.outcome = 'timeout';
      job.ipcStatus = 'timeout';
      job.ipcReturn = job.ipcStart + config.timeout_ns;
      job.finish = job.ipcReturn;
      job.status = job.finish > job.deadline ? 'late' : 'error';
      job.measured = true;
      job.previewComplete = service.reply;
      job.previewAge = service.reply - planned;
    } else {
      job.ipcStatus = 'ok';
      job.ipcReturn = service.reply;
      job.finish = service.reply;
      job.previewComplete = service.reply;
      job.previewAge = service.reply - planned;
      job.status = service.reply <= job.deadline ? 'on_time' : 'late';
    }
    services.push(service);
    nextFree = job.finish;
  }
  return makeTrace(config, jobs, services);
}

interface Completion {
  when: number;
  jobId: number;
}

function pushHeap(heap: Completion[], value: Completion): void {
  heap.push(value);
  let index = heap.length - 1;
  while (index > 0) {
    const parent = Math.floor((index - 1) / 2);
    if (heap[parent]!.when <= heap[index]!.when) break;
    [heap[parent], heap[index]] = [heap[index]!, heap[parent]!];
    index = parent;
  }
}

function popHeap(heap: Completion[]): Completion | undefined {
  if (heap.length === 0) return undefined;
  const result = heap[0]!;
  const last = heap.pop()!;
  if (heap.length > 0) {
    heap[0] = last;
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < heap.length && heap[left]!.when < heap[smallest]!.when) smallest = left;
      if (right < heap.length && heap[right]!.when < heap[smallest]!.when) smallest = right;
      if (smallest === index) break;
      [heap[smallest], heap[index]] = [heap[index]!, heap[smallest]!];
      index = smallest;
    }
  }
  return result;
}

function scheduleQueued(
  config: SimulationConfig,
  jobId: number,
  send: number,
  jobs: Job[],
  services: Service[],
  heap: Completion[],
): void {
  const service = serviceFromConfig(config, jobId, send);
  services.push(service);
  const job = jobs[jobId]!;
  job.previewComplete = service.reply;
  job.previewAge = service.reply - job.planned;
  pushHeap(heap, { when: service.reply, jobId });
}

function simulateQueued(config: SimulationConfig): Trace {
  const jobs: Job[] = [];
  const services: Service[] = [];
  const heap: Completion[] = [];
  const ring: number[] = [];
  let ringHead = 0;
  let ringLength = 0;
  let inFlight = -1;
  let lastFinish = 0;
  let maxDepth = 0;
  let drops = 0;

  for (let id = 0; id < config.jobs; id += 1) {
    const planned = id * config.period_ns;
    const job = emptyJob(id, planned, config);
    jobs.push(job);
    if (planned < lastFinish) {
      job.status = 'skipped';
      job.measured = false;
      continue;
    }
    job.measured = id >= config.warmup;
    const enqueue = planned + config.work_ns + config.handoff_ns;
    job.finish = enqueue;
    job.deadline = planned + config.deadline_ns;
    job.status = enqueue <= job.deadline ? 'on_time' : 'late';
    job.queueDepth = ringLength;
    lastFinish = enqueue;

    while (heap.length > 0 && heap[0]!.when <= enqueue) {
      const done = popHeap(heap)!;
      inFlight = -1;
      if (ringLength > 0) {
        const next = ring[ringHead]!;
        ringHead = (ringHead + 1) % config.queue_capacity;
        ringLength -= 1;
        scheduleQueued(config, next, done.when, jobs, services, heap);
        inFlight = next;
      }
    }

    if (ringLength >= config.queue_capacity) {
      job.queueStatus = 'dropped';
      drops += 1;
      continue;
    }
    ring[(ringHead + ringLength) % config.queue_capacity] = id;
    ringLength += 1;
    maxDepth = Math.max(maxDepth, ringLength);
    job.queueStatus = 'accepted';
    job.queueDepth = ringLength;

    if (inFlight === -1 && ringLength > 0) {
      const next = ring[ringHead]!;
      ringHead = (ringHead + 1) % config.queue_capacity;
      ringLength -= 1;
      scheduleQueued(config, next, enqueue, jobs, services, heap);
      inFlight = next;
    }
  }

  while (heap.length > 0) {
    const done = popHeap(heap)!;
    inFlight = -1;
    if (ringLength > 0) {
      const next = ring[ringHead]!;
      ringHead = (ringHead + 1) % config.queue_capacity;
      ringLength -= 1;
      scheduleQueued(config, next, done.when, jobs, services, heap);
      inFlight = next;
    }
  }
  void drops;
  void maxDepth;
  return makeTrace(config, jobs, services);
}

export interface SimulationInput {
  mode: 'sync' | 'queued';
  periodUs: number;
  deadlineUs: number;
  jobs: number;
  stallJob: number;
  stallMs: number;
  timeoutMs: number;
  queueCapacity: number;
  workUs: number;
  serviceUs: number;
  handoffUs: number;
  seed: number;
  pairId: string;
}

export function inputToConfig(input: SimulationInput): SimulationConfig {
  return {
    mode: input.mode,
    pairId: input.pairId,
    seed: input.seed,
    period_ns: Math.round(input.periodUs * 1000),
    deadline_ns: Math.round(input.deadlineUs * 1000),
    jobs: input.jobs,
    stall_job: input.stallJob,
    stall_ns: Math.round(input.stallMs * 1_000_000),
    timeout_ns: Math.round(input.timeoutMs * 1_000_000),
    queue_capacity: input.queueCapacity,
    work_ns: Math.round(input.workUs * 1000),
    service_ns: Math.round(input.serviceUs * 1000),
    handoff_ns: Math.round(input.handoffUs * 1000),
    warmup: 0,
  };
}

export function traceToNdjson(trace: Trace): string {
  return [trace.run, ...trace.jobs, ...trace.services].map((record) => JSON.stringify(record)).join('\n') + '\n';
}

export function simulatePair(input: Omit<SimulationInput, 'mode'>): { sync: Trace; queued: Trace } {
  return {
    sync: simulate(inputToConfig({ ...input, mode: 'sync' })),
    queued: simulate(inputToConfig({ ...input, mode: 'queued' })),
  };
}
