#include "afterimage.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define AI_IPC_TRANSIT_NS 20000ULL

typedef struct {
    uint64_t when_ns;
    uint32_t job_id;
} ai_completion;

typedef struct {
    ai_completion data[512];
    size_t size;
} ai_heap;

static void heap_push(ai_heap* heap, uint64_t when_ns, uint32_t job_id) {
    size_t index = heap->size++;
    heap->data[index].when_ns = when_ns;
    heap->data[index].job_id = job_id;
    while (index > 0) {
        size_t parent = (index - 1) / 2;
        if (heap->data[parent].when_ns <= heap->data[index].when_ns) break;
        ai_completion tmp = heap->data[parent];
        heap->data[parent] = heap->data[index];
        heap->data[index] = tmp;
        index = parent;
    }
}

static int heap_pop(ai_heap* heap, ai_completion* out) {
    if (heap->size == 0) return 0;
    *out = heap->data[0];
    heap->data[0] = heap->data[--heap->size];
    size_t index = 0;
    while (1) {
        size_t left = index * 2 + 1;
        size_t right = left + 1;
        size_t smallest = index;
        if (left < heap->size && heap->data[left].when_ns < heap->data[smallest].when_ns) smallest = left;
        if (right < heap->size && heap->data[right].when_ns < heap->data[smallest].when_ns) smallest = right;
        if (smallest == index) break;
        ai_completion tmp = heap->data[smallest];
        heap->data[smallest] = heap->data[index];
        heap->data[index] = tmp;
        index = smallest;
    }
    return 1;
}

static void init_job(ai_job* job, uint32_t id, uint64_t planned, const ai_config* config) {
    memset(job, 0, sizeof(*job));
    job->job_id = id;
    job->planned_release_ns = planned;
    job->deadline_abs_ns = planned + config->deadline_ns;
    job->request_id = (int32_t)id;
    job->queue_status = AI_QUEUE_NA;
    job->ipc_status = AI_IPC_NA;
    job->status = AI_JOB_UNKNOWN;
}

static void fill_timing(ai_job* job) {
    if (job->finish_ns >= job->planned_release_ns) {
        job->response_ns = (int64_t)(job->finish_ns - job->planned_release_ns);
        job->slack_ns = (int64_t)job->deadline_abs_ns - (int64_t)job->finish_ns;
    }
}

static int service_from_config(const ai_config* config, uint32_t job_id, uint64_t send_ns,
                               ai_service* service) {
    memset(service, 0, sizeof(*service));
    service->job_id = job_id;
    service->request_id = (int32_t)job_id;
    service->received_ns = send_ns + AI_IPC_TRANSIT_NS;
    service->outcome = AI_IPC_OK;
    if (config->stall_ns > 0 && job_id == config->stall_job) {
        service->delay_start_ns = service->received_ns;
        service->delay_end_ns = service->received_ns + config->stall_ns;
    }
    service->reply_ns = (service->delay_end_ns ? service->delay_end_ns : service->received_ns) +
                        config->service_ns;
    return 1;
}

static int simulate_sync(const ai_config* config, ai_job* jobs, ai_service* services,
                         ai_summary* summary) {
    uint64_t next_free_ns = 0;
    uint32_t stall_triggered = 0;
    memset(services, 0, sizeof(ai_service) * config->jobs);

    for (uint32_t i = 0; i < config->jobs; ++i) {
        const uint64_t planned = (uint64_t)i * config->period_ns;
        ai_job* job = &jobs[i];
        init_job(job, i, planned, config);

        if (planned < next_free_ns) {
            job->status = AI_JOB_SKIPPED;
            job->measured = 0;
            continue;
        }

        job->measured = (i >= config->warmup) ? 1 : 0;
        job->actual_start_ns = planned;
        job->ipc_start_ns = planned + config->work_ns;

        ai_service service;
        service_from_config(config, i, job->ipc_start_ns, &service);
        services[i] = service;
        if (service.delay_start_ns) stall_triggered = 1;

        const uint64_t ipc_elapsed = service.reply_ns - job->ipc_start_ns;
        if (ipc_elapsed > config->timeout_ns) {
            job->ipc_status = AI_IPC_TIMEOUT;
            services[i].outcome = AI_IPC_TIMEOUT;
            job->ipc_return_ns = job->ipc_start_ns + config->timeout_ns;
            job->finish_ns = job->ipc_return_ns;
            job->status = job->finish_ns <= job->deadline_abs_ns ? AI_JOB_ERROR : AI_JOB_LATE;
        } else {
            job->ipc_status = AI_IPC_OK;
            job->ipc_return_ns = service.reply_ns;
            job->finish_ns = service.reply_ns;
            job->preview_complete_ns = service.reply_ns;
            job->preview_age_ns = service.reply_ns - planned;
            job->status = job->finish_ns <= job->deadline_abs_ns ? AI_JOB_ON_TIME : AI_JOB_LATE;
        }
        fill_timing(job);
        next_free_ns = job->finish_ns;
    }

    summary->stall_triggered = stall_triggered;
    return 1;
}

static void schedule_queued(const ai_config* config, uint32_t job_id, uint64_t send_ns,
                            ai_job* jobs, ai_service* services, ai_heap* heap,
                            uint32_t* in_flight) {
    ai_service service;
    service_from_config(config, job_id, send_ns, &service);
    services[job_id] = service;
    jobs[job_id].preview_complete_ns = service.reply_ns;
    jobs[job_id].preview_age_ns = service.reply_ns - jobs[job_id].planned_release_ns;
    if (service.delay_start_ns) {
        /* stall_triggered is derived later from service records. */
    }
    heap_push(heap, service.reply_ns, job_id);
    *in_flight = job_id;
}

static int simulate_queued(const ai_config* config, ai_job* jobs, ai_service* services,
                            ai_summary* summary) {
    uint32_t* ring = (uint32_t*)calloc(config->queue_capacity, sizeof(uint32_t));
    if (!ring) return 0;
    uint32_t ring_head = 0;
    uint32_t ring_len = 0;
    uint64_t last_finish_ns = 0;
    uint32_t in_flight = UINT32_MAX;
    uint32_t max_depth = 0;
    uint32_t drops = 0;
    ai_heap heap;
    heap.size = 0;
    memset(services, 0, sizeof(ai_service) * config->jobs);

    for (uint32_t i = 0; i < config->jobs; ++i) {
        const uint64_t planned = (uint64_t)i * config->period_ns;
        const uint64_t enqueue_ns = planned + config->work_ns + config->handoff_ns;
        ai_job* job = &jobs[i];
        init_job(job, i, planned, config);
        job->measured = (i >= config->warmup) ? 1 : 0;
        if (planned < last_finish_ns) {
            job->status = AI_JOB_SKIPPED;
            job->measured = 0;
            continue;
        }
        job->actual_start_ns = planned;
        job->finish_ns = enqueue_ns;
        job->status = job->finish_ns <= job->deadline_abs_ns ? AI_JOB_ON_TIME : AI_JOB_LATE;
        fill_timing(job);
        last_finish_ns = job->finish_ns;

        while (heap.size > 0 && heap.data[0].when_ns <= enqueue_ns) {
            ai_completion done;
            heap_pop(&heap, &done);
            in_flight = UINT32_MAX;
            if (ring_len > 0) {
                uint32_t next = ring[ring_head];
                ring_head = (ring_head + 1) % config->queue_capacity;
                --ring_len;
                schedule_queued(config, next, done.when_ns, jobs, services, &heap, &in_flight);
            }
        }

        if (ring_len >= config->queue_capacity) {
            job->queue_status = AI_QUEUE_DROPPED;
            job->queue_depth = (int32_t)ring_len;
            ++drops;
            continue;
        }

        ring[(ring_head + ring_len) % config->queue_capacity] = i;
        ++ring_len;
        if (ring_len > max_depth) max_depth = ring_len;
        job->queue_status = AI_QUEUE_ACCEPTED;
        job->queue_depth = (int32_t)ring_len;

        if (in_flight == UINT32_MAX && ring_len > 0) {
            uint32_t next = ring[ring_head];
            ring_head = (ring_head + 1) % config->queue_capacity;
            --ring_len;
            schedule_queued(config, next, enqueue_ns, jobs, services, &heap, &in_flight);
        }
    }

    while (heap.size > 0) {
        ai_completion done;
        heap_pop(&heap, &done);
        in_flight = UINT32_MAX;
        if (ring_len > 0) {
            uint32_t next = ring[ring_head];
            ring_head = (ring_head + 1) % config->queue_capacity;
            --ring_len;
            schedule_queued(config, next, done.when_ns, jobs, services, &heap, &in_flight);
        }
    }

    /* Derive the stall trigger from the service records. */
    uint32_t stall_triggered = 0;
    for (uint32_t i = 0; i < config->jobs; ++i) {
        if (services[i].delay_start_ns) stall_triggered = 1;
    }

    summary->preview_drops = drops;
    summary->max_queue_depth = max_depth;
    summary->stall_triggered = stall_triggered;
    free(ring);
    return 1;
}

static int compare_u64(const void* a, const void* b) {
    const uint64_t va = *(const uint64_t*)a;
    const uint64_t vb = *(const uint64_t*)b;
    return va < vb ? -1 : (va > vb ? 1 : 0);
}

static uint64_t percentile(const uint64_t* sorted, size_t count, double p) {
    if (count == 0) return 0;
    double raw = p * (double)count;
    size_t rank = (size_t)(raw + 0.999999999);
    if (rank < 1) rank = 1;
    if (rank > count) rank = count;
    return sorted[rank - 1];
}

int ai_run_portable(const ai_config* config, ai_job* jobs, size_t jobs_capacity,
                    ai_service* services, size_t services_capacity,
                    ai_summary* summary, char* error, size_t error_size) {
    (void)error;
    (void)error_size;
    if (jobs_capacity < config->jobs || services_capacity < config->jobs) return 0;
    memset(jobs, 0, sizeof(ai_job) * config->jobs);
    memset(summary, 0, sizeof(*summary));

    int ok = config->mode == AI_MODE_QUEUED
                 ? simulate_queued(config, jobs, services, summary)
                 : simulate_sync(config, jobs, services, summary);
    if (!ok) return 0;

    ai_compute_summary(config, jobs, config->jobs, services, config->jobs, summary);
    snprintf(summary->scheduling_policy, sizeof(summary->scheduling_policy), "%s", "modeled");
    summary->scheduling_priority = -1;
    snprintf(summary->scheduling_note, sizeof(summary->scheduling_note), "%s",
             "virtual fixed-priority scheduler; not a kernel observation");
    snprintf(summary->experiment_status, sizeof(summary->experiment_status), "%s",
             (config->stall_ns > 0 && !summary->stall_triggered) ? "inconclusive" : "complete");
    return 1;
}

void ai_compute_summary(const ai_config* config, const ai_job* jobs, size_t job_count,
                        const ai_service* services, size_t service_count,
                        ai_summary* summary) {
    (void)services;
    (void)service_count;
    const uint32_t preserve_drops = summary->preview_drops;
    const uint32_t preserve_depth = summary->max_queue_depth;
    const uint32_t preserve_stall = summary->stall_triggered;
    char preserve_policy[32];
    char preserve_note[64];
    int preserve_priority = summary->scheduling_priority;
    snprintf(preserve_policy, sizeof(preserve_policy), "%s", summary->scheduling_policy);
    snprintf(preserve_note, sizeof(preserve_note), "%s", summary->scheduling_note);
    memset(summary, 0, sizeof(*summary));
    summary->preview_drops = preserve_drops;
    summary->max_queue_depth = preserve_depth;
    summary->stall_triggered = preserve_stall;
    summary->scheduling_priority = preserve_priority;
    snprintf(summary->scheduling_policy, sizeof(summary->scheduling_policy), "%s", preserve_policy);
    snprintf(summary->scheduling_note, sizeof(summary->scheduling_note), "%s", preserve_note);
    summary->scheduled = (uint32_t)job_count;
    uint64_t* responses = (uint64_t*)calloc(job_count ? job_count : 1, sizeof(uint64_t));
    size_t response_count = 0;
    uint32_t current_fail_run = 0;
    summary->worst_slack_ns = INT64_MAX;

    for (size_t i = 0; i < job_count; ++i) {
        if (i < config->warmup) continue;
        const ai_job* job = &jobs[i];
        if (job->status == AI_JOB_SKIPPED) {
            ++summary->skipped;
            current_fail_run = 0;
            continue;
        }
        if (job->status == AI_JOB_UNKNOWN) {
            ++summary->unknown;
            continue;
        }
        if (job->measured) {
            ++summary->measured;
            if (job->finish_ns > 0) {
                responses[response_count++] = (uint64_t)job->response_ns;
            }
            if (job->slack_ns < summary->worst_slack_ns) summary->worst_slack_ns = job->slack_ns;
            if (job->response_ns > (int64_t)summary->max_response_ns) {
                summary->max_response_ns = (uint64_t)job->response_ns;
            }
        }
        if (job->status == AI_JOB_ON_TIME) {
            ++summary->completed;
            current_fail_run = 0;
        } else if (job->status == AI_JOB_LATE) {
            ++summary->completed;
            ++summary->late;
            ++current_fail_run;
            if (current_fail_run > summary->longest_failure_run) {
                summary->longest_failure_run = current_fail_run;
            }
        }
        if (job->ipc_status == AI_IPC_TIMEOUT) ++summary->timeouts;
    }

    if (response_count > 0) {
        qsort(responses, response_count, sizeof(uint64_t), compare_u64);
        summary->median_response_ns = percentile(responses, response_count, 0.50);
        summary->p95_response_ns = percentile(responses, response_count, 0.95);
        summary->p99_response_ns = percentile(responses, response_count, 0.99);
    }
    if (summary->worst_slack_ns == INT64_MAX) summary->worst_slack_ns = 0;
    free(responses);
}
