/*
 * AFTERIMAGE QNX 8.0 native experiment engine.
 *
 * This file is compiled only when CMake sees QNX (or when built directly with
 * qcc). It uses documented Neutrino interfaces:
 *   ChannelCreate / ConnectAttach / MsgReceive / MsgReply / MsgSend
 *   TimerTimeout(_NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY)
 *   SchedGet / clock_gettime / clock_nanosleep
 *
 * The experiment is one process with a service thread, a worker thread and,
 * in queued mode, a sender thread. It does not claim process isolation.
 *
 * QNX 8.0 QEMU VERIFIED (x86_64). Hardware execution and hardware
 * timing are not claimed. See docs/QNX_INTEGRATION.md and docs/LIMITATIONS.md.
 */

#include "afterimage.h"

#include <errno.h>
#include <pthread.h>
#include <sched.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/neutrino.h>
#include <time.h>
#include <unistd.h>
#include <sys/trace.h>

/* User trace events: each phase carries the job id for kernel-side correlation.
 * The captured evidence in this repository correlates THREAD/COMM events; see
 * docs/KERNEL_TRACE.md. */
#define AI_TRACE_EVENT(phase, job) \
    TraceEvent(_NTO_TRACE_INSERTSUSEREVENT, (int)(phase), (int)(job), 0)

int qnx_backend_available(void) { return 1; }

typedef struct {
    uint32_t job_id;
} ai_request;

typedef struct {
    uint64_t received_ns;
    uint64_t delay_start_ns;
    uint64_t delay_end_ns;
    uint64_t reply_ns;
    int32_t outcome;
} ai_reply;

typedef struct {
    const ai_config* config;
    ai_job* jobs;
    ai_service* services;
    ai_summary* summary;
    ai_spsc queue;
    int chid;
    int coid;
    _Atomic uint64_t origin_ns;
    atomic_uint ready;
    atomic_uint service_stop;
    atomic_uint producer_done;
    atomic_uint stall_triggered;
    atomic_uint queue_drops;
    uint32_t max_queue_depth;
} ai_engine;

static uint64_t monotonic_ns(void) {
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0) return 0;
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

static void sleep_until_ns(uint64_t deadline_ns) {
    struct timespec ts;
    ts.tv_sec = (time_t)(deadline_ns / 1000000000ULL);
    ts.tv_nsec = (long)(deadline_ns % 1000000000ULL);
    int rc;
    do {
        rc = clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &ts, NULL);
    } while (rc == EINTR);
}

/* Bounded busy work. This is deliberately not a sleep: the worker and service
 * consume CPU in the same way as the modelled work. */
static void busy_work_ns(uint64_t duration_ns) {
    const uint64_t end = monotonic_ns() + duration_ns;
    while (monotonic_ns() < end) {
        /* spin */
    }
}

static void *service_thread(void* argument) {
    ai_engine* engine = (ai_engine*)argument;
    engine->chid = ChannelCreate(0);
    if (engine->chid == -1) {
        atomic_store(&engine->ready, 1);
        return NULL;
    }
    atomic_store(&engine->ready, 1);

    while (!atomic_load(&engine->service_stop)) {
        uint64_t timeout = 100000000ULL; /* 100 ms, so stop is observed */
        TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_RECEIVE, NULL, &timeout, NULL);
        ai_request request;
        struct _msg_info info;
        const int rc = MsgReceive(engine->chid, &request, sizeof(request), &info);
        if (rc == -1) {
            if (errno == ETIMEDOUT) continue;
            break;
        }

        AI_TRACE_EVENT(3, request.job_id); /* service receive */

        ai_reply reply;
        memset(&reply, 0, sizeof(reply));
        reply.received_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        reply.outcome = AI_IPC_OK;

        if (engine->config->stall_ns > 0 &&
            request.job_id == engine->config->stall_job) {
            reply.delay_start_ns = reply.received_ns;
            busy_work_ns(engine->config->stall_ns);
            reply.delay_end_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
            atomic_store(&engine->stall_triggered, 1);
        }

        busy_work_ns(engine->config->service_ns);
        reply.reply_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        AI_TRACE_EVENT(4, request.job_id); /* service reply */
        MsgReply(rc, 0, &reply, sizeof(reply));
    }
    return NULL;
}

static int timed_send(ai_engine* engine, uint32_t job_id, ai_service* service,
                      ai_job* job) {
    ai_request request;
    request.job_id = job_id;
    ai_reply reply;
    memset(&reply, 0, sizeof(reply));

    service->job_id = job_id;
    service->request_id = (int32_t)job_id;
    job->ipc_start_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
    AI_TRACE_EVENT(2, job_id); /* IPC send start */

    uint64_t timeout = engine->config->timeout_ns;
    if (TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY,
                     NULL, &timeout, NULL) == -1) {
        const int error = errno;
        job->error_code = error;
        job->ipc_status = AI_IPC_ERROR;
        job->ipc_return_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        service->outcome = AI_IPC_ERROR;
        return 0;
    }

    const int rc = MsgSend(engine->coid, &request, sizeof(request), &reply, sizeof(reply));
    const int send_error = rc == -1 ? errno : 0;
    const uint64_t end_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);

    job->ipc_return_ns = end_ns;
    AI_TRACE_EVENT(5, job_id); /* IPC send return */
    if (rc == -1) {
        job->error_code = send_error;
        if (send_error == ETIMEDOUT) {
            job->ipc_status = AI_IPC_TIMEOUT;
            service->outcome = AI_IPC_TIMEOUT;
        } else {
            job->ipc_status = AI_IPC_ERROR;
            service->outcome = AI_IPC_ERROR;
        }
        return 0;
    }

    job->ipc_status = AI_IPC_OK;
    service->received_ns = reply.received_ns;
    service->delay_start_ns = reply.delay_start_ns;
    service->delay_end_ns = reply.delay_end_ns;
    service->reply_ns = reply.reply_ns;
    service->outcome = (ai_ipc_status)reply.outcome;
    return 1;
}

static void record_job_status(ai_engine* engine, ai_job* job) {
    const uint64_t deadline = job->planned_release_ns + engine->config->deadline_ns;
    job->deadline_abs_ns = deadline;
    job->response_ns = (int64_t)job->finish_ns - (int64_t)job->planned_release_ns;
    job->slack_ns = (int64_t)deadline - (int64_t)job->finish_ns;
    if (job->ipc_status == AI_IPC_TIMEOUT || job->ipc_status == AI_IPC_ERROR) {
        job->status = job->finish_ns <= deadline ? AI_JOB_ERROR : AI_JOB_LATE;
    } else {
        job->status = job->finish_ns <= deadline ? AI_JOB_ON_TIME : AI_JOB_LATE;
    }
}

static void *sync_worker(void* argument) {
    ai_engine* engine = (ai_engine*)argument;
    struct sched_param param;
    const int policy = SchedGet(0, 0, &param);
    if (policy >= 0) {
        snprintf(engine->summary->scheduling_policy,
                 sizeof(engine->summary->scheduling_policy), "%s",
                 policy == SCHED_FIFO ? "SCHED_FIFO"
                 : policy == SCHED_RR ? "SCHED_RR"
                 : "other");
        engine->summary->scheduling_priority = param.sched_priority;
        snprintf(engine->summary->scheduling_note,
                 sizeof(engine->summary->scheduling_note), "%s",
                 "observed on the worker thread with SchedGet");
    }

    atomic_store_explicit(&engine->origin_ns, monotonic_ns(), memory_order_release);
    uint64_t last_finish_ns = 0;
    for (uint32_t i = 0; i < engine->config->jobs; ++i) {
        const uint64_t planned = (uint64_t)i * engine->config->period_ns;
        ai_job* job = &engine->jobs[i];
        memset(job, 0, sizeof(*job));
        job->job_id = i;
        job->planned_release_ns = planned;
        job->deadline_abs_ns = planned + engine->config->deadline_ns;
        job->request_id = (int32_t)i;
        job->measured = i >= engine->config->warmup;

        if (planned < last_finish_ns) {
            job->status = AI_JOB_SKIPPED;
            job->measured = 0;
            AI_TRACE_EVENT(7, i); /* release skipped */
            continue;
        }

        const uint64_t target = atomic_load_explicit(&engine->origin_ns, memory_order_acquire) + planned;
        if (monotonic_ns() < target) sleep_until_ns(target);
        AI_TRACE_EVENT(1, i); /* release started */
        const uint64_t start = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        job->actual_start_ns = start;
        busy_work_ns(engine->config->work_ns);
        job->ipc_start_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);

        ai_service service;
        memset(&service, 0, sizeof(service));
        timed_send(engine, i, &service, job);
        engine->services[i] = service;
        job->finish_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        record_job_status(engine, job);
        AI_TRACE_EVENT(6, i); /* release finished */
        last_finish_ns = job->finish_ns;
    }
    atomic_store(&engine->producer_done, 1);
    return NULL;
}

static void *queued_worker(void* argument) {
    ai_engine* engine = (ai_engine*)argument;
    struct sched_param param;
    const int policy = SchedGet(0, 0, &param);
    if (policy >= 0) {
        snprintf(engine->summary->scheduling_policy,
                 sizeof(engine->summary->scheduling_policy), "%s",
                 policy == SCHED_FIFO ? "SCHED_FIFO"
                 : policy == SCHED_RR ? "SCHED_RR"
                 : "other");
        engine->summary->scheduling_priority = param.sched_priority;
        snprintf(engine->summary->scheduling_note,
                 sizeof(engine->summary->scheduling_note), "%s",
                 "observed on the worker thread with SchedGet");
    }

    atomic_store_explicit(&engine->origin_ns, monotonic_ns(), memory_order_release);
    uint64_t last_finish_ns = 0;
    for (uint32_t i = 0; i < engine->config->jobs; ++i) {
        const uint64_t planned = (uint64_t)i * engine->config->period_ns;
        ai_job* job = &engine->jobs[i];
        memset(job, 0, sizeof(*job));
        job->job_id = i;
        job->planned_release_ns = planned;
        job->deadline_abs_ns = planned + engine->config->deadline_ns;
        job->request_id = (int32_t)i;
        job->measured = i >= engine->config->warmup;

        if (planned < last_finish_ns) {
            job->status = AI_JOB_SKIPPED;
            job->measured = 0;
            AI_TRACE_EVENT(7, i); /* release skipped */
            continue;
        }

        const uint64_t target = atomic_load_explicit(&engine->origin_ns, memory_order_acquire) + planned;
        if (monotonic_ns() < target) sleep_until_ns(target);
        AI_TRACE_EVENT(1, i); /* release started */
        job->actual_start_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        busy_work_ns(engine->config->work_ns);
        job->queue_depth = (int32_t)ai_spsc_depth(&engine->queue);
        job->queue_status = ai_spsc_push(&engine->queue, i) ? AI_QUEUE_ACCEPTED
                                                            : AI_QUEUE_DROPPED;
        /* The worker's completion boundary includes the bounded handoff. */
        job->finish_ns = monotonic_ns() - atomic_load_explicit(&engine->origin_ns, memory_order_acquire);
        AI_TRACE_EVENT(6, i); /* release finished (handoff complete) */
        last_finish_ns = job->finish_ns;
        if (job->queue_status == AI_QUEUE_DROPPED) {
            atomic_fetch_add(&engine->queue_drops, 1);
        } else {
            const uint32_t depth = ai_spsc_depth(&engine->queue);
            if (depth > engine->max_queue_depth) engine->max_queue_depth = depth;
        }
        job->status = job->finish_ns <= job->deadline_abs_ns ? AI_JOB_ON_TIME : AI_JOB_LATE;
        job->response_ns = (int64_t)job->finish_ns - (int64_t)job->planned_release_ns;
        job->slack_ns = (int64_t)job->deadline_abs_ns - (int64_t)job->finish_ns;
    }
    atomic_store(&engine->producer_done, 1);
    return NULL;
}

static void *sender_thread(void* argument) {
    ai_engine* engine = (ai_engine*)argument;
    while (!atomic_load(&engine->producer_done) ||
           ai_spsc_depth(&engine->queue) > 0) {
        uint32_t job_id = 0;
        if (!ai_spsc_pop(&engine->queue, &job_id)) {
            sched_yield();
            continue;
        }
        ai_service service;
        memset(&service, 0, sizeof(service));
        ai_job* job = &engine->jobs[job_id];
        timed_send(engine, job_id, &service, job);
        engine->services[job_id] = service;
    }
    return NULL;
}

int ai_run_qnx(const ai_config* config, ai_job* jobs, size_t jobs_capacity,
               ai_service* services, size_t services_capacity,
               ai_summary* summary, char* error, size_t error_size) {
    if (jobs_capacity < config->jobs || services_capacity < config->jobs) {
        snprintf(error, error_size, "job buffers are too small");
        return 0;
    }
    memset(jobs, 0, sizeof(ai_job) * config->jobs);
    memset(services, 0, sizeof(ai_service) * config->jobs);
    memset(summary, 0, sizeof(*summary));

    /* Make sure the user-event class is enabled and prove the API works. */
    {
        int trc1 = TraceEvent(_NTO_TRACE_ADDCLASS, _NTO_TRACE_USER);
        int trc2 = TraceEvent(_NTO_TRACE_ADDALLCLASSES);
        int trc0 = TraceEvent(_NTO_TRACE_INSERTSUSEREVENT, 99, 1, 0);
        fprintf(stderr, "AFTERIMAGE_TRACE addclass=%d addall=%d rc=%d errno=%d\n", trc1, trc2, trc0, errno);
    }

    ai_engine engine;
    memset(&engine, 0, sizeof(engine));
    engine.config = config;
    engine.jobs = jobs;
    engine.services = services;
    engine.summary = summary;
    engine.chid = -1;
    engine.coid = -1;
    atomic_init(&engine.origin_ns, 0);
    atomic_init(&engine.ready, 0);
    atomic_init(&engine.service_stop, 0);
    atomic_init(&engine.producer_done, 0);
    atomic_init(&engine.stall_triggered, 0);
    atomic_init(&engine.queue_drops, 0);

    if (config->mode == AI_MODE_QUEUED) {
        if (!ai_spsc_init(&engine.queue, config->queue_capacity)) {
            snprintf(error, error_size, "cannot allocate the bounded queue");
            return 0;
        }
    }

    pthread_t service;
    if (pthread_create(&service, NULL, service_thread, &engine) != 0) {
        snprintf(error, error_size, "cannot create the service thread");
        if (config->mode == AI_MODE_QUEUED) ai_spsc_destroy(&engine.queue);
        return 0;
    }
    while (!atomic_load(&engine.ready)) sched_yield();
    if (engine.chid == -1) {
        snprintf(error, error_size, "ChannelCreate failed");
        pthread_join(service, NULL);
        if (config->mode == AI_MODE_QUEUED) ai_spsc_destroy(&engine.queue);
        return 0;
    }

    engine.coid = ConnectAttach(0, 0, engine.chid, _NTO_SIDE_CHANNEL, 0);
    if (engine.coid == -1) {
        snprintf(error, error_size, "ConnectAttach failed");
        atomic_store(&engine.service_stop, 1);
        pthread_join(service, NULL);
        if (config->mode == AI_MODE_QUEUED) ai_spsc_destroy(&engine.queue);
        return 0;
    }

    pthread_t worker;
    pthread_t sender;
    const int worker_rc = pthread_create(&worker, NULL,
                                         config->mode == AI_MODE_QUEUED ? queued_worker
                                                                        : sync_worker,
                                         &engine);
    if (worker_rc != 0) {
        snprintf(error, error_size, "cannot create the worker thread");
        ConnectDetach(engine.coid);
        atomic_store(&engine.service_stop, 1);
        pthread_join(service, NULL);
        if (config->mode == AI_MODE_QUEUED) ai_spsc_destroy(&engine.queue);
        return 0;
    }

    if (config->mode == AI_MODE_QUEUED) {
        if (pthread_create(&sender, NULL, sender_thread, &engine) != 0) {
            snprintf(error, error_size, "cannot create the sender thread");
            atomic_store(&engine.service_stop, 1);
            pthread_join(worker, NULL);
            pthread_join(service, NULL);
            ConnectDetach(engine.coid);
            ai_spsc_destroy(&engine.queue);
            return 0;
        }
    }

    pthread_join(worker, NULL);
    if (config->mode == AI_MODE_QUEUED) pthread_join(sender, NULL);

    atomic_store(&engine.service_stop, 1);
    pthread_join(service, NULL);
    ConnectDetach(engine.coid);
    ChannelDestroy(engine.chid);
    if (config->mode == AI_MODE_QUEUED) ai_spsc_destroy(&engine.queue);

    summary->stall_triggered = atomic_load(&engine.stall_triggered);
    summary->preview_drops = atomic_load(&engine.queue_drops);
    summary->max_queue_depth = engine.max_queue_depth;
    ai_compute_summary(config, jobs, config->jobs, services, config->jobs, summary);
    snprintf(summary->experiment_status, sizeof(summary->experiment_status), "%s",
             (config->stall_ns > 0 && !summary->stall_triggered) ? "inconclusive" : "complete");
    return 1;
}


