#include "afterimage.h"

#include <errno.h>
#include <stdio.h>
#include <string.h>
#include <time.h>

#ifdef _WIN32
#include <windows.h>
#else
#include <sys/utsname.h>
#endif

uint64_t ai_now_ns(void) {
#ifdef _WIN32
    LARGE_INTEGER frequency;
    LARGE_INTEGER counter;
    QueryPerformanceFrequency(&frequency);
    QueryPerformanceCounter(&counter);
    return (uint64_t)((long double)counter.QuadPart * 1000000000.0L / (long double)frequency.QuadPart);
#else
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0) return 0;
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
#endif
}

static void json_string(FILE* out, const char* text) {
    fputc('"', out);
    for (const unsigned char* p = (const unsigned char*)text; *p; ++p) {
        switch (*p) {
            case '"': fputs("\\\"", out); break;
            case '\\': fputs("\\\\", out); break;
            case '\b': fputs("\\b", out); break;
            case '\f': fputs("\\f", out); break;
            case '\n': fputs("\\n", out); break;
            case '\r': fputs("\\r", out); break;
            case '\t': fputs("\\t", out); break;
            default:
                if (*p < 0x20) fprintf(out, "\\u%04x", *p);
                else fputc(*p, out);
        }
    }
    fputc('"', out);
}

static const char* platform_name(void) {
#if defined(_WIN32)
    return "Windows";
#elif defined(__QNX__)
    return "QNX";
#elif defined(__linux__)
    return "Linux";
#else
    return "POSIX";
#endif
}

int ai_write_trace(const ai_config* config, const ai_job* jobs, size_t job_count,
                   const ai_service* services, size_t service_count,
                   const ai_summary* summary, const char* path, ai_source source,
                   char* error, size_t error_size) {
    FILE* out = fopen(path, "wb");
    if (!out) {
        snprintf(error, error_size, "cannot open output: %s", strerror(errno));
        return 0;
    }

    char run_id[128];
    snprintf(run_id, sizeof(run_id), "%s-%s-%llu", config->pair_id, ai_mode_name(config->mode),
             (unsigned long long)config->seed);
    fputs("{\"type\":\"run\",\"schema\":", out);
    json_string(out, AI_SCHEMA);
    fputs(",\"run_id\":", out);
    json_string(out, run_id);
    fputc(',', out);
    fputs("\"pair_id\":", out);
    json_string(out, config->pair_id);
    fprintf(out, ",\"mode\":\"%s\",\"source\":\"%s\",\"environment\":\"%s\",",
            ai_mode_name(config->mode), ai_source_name(source),
            source == AI_SOURCE_QNX_HARDWARE || source == AI_SOURCE_QNX_QEMU
                ? "qnx-native"
                : "portable-simulator");
    fputs("\"qnx_version\":", out);
    if (source == AI_SOURCE_QNX_HARDWARE || source == AI_SOURCE_QNX_QEMU || source == AI_SOURCE_QNX_UNKNOWN) {
        json_string(out, "QNX 8.0");
    } else {
        fputs("null", out);
    }
    fprintf(out, ",\"backend\":\"%s\",\"target\":\"%s\",\"target_source\":\"%s\",",
            ai_backend_name(config->backend), ai_target_name(config->target),
            config->target_declared ? "user-declared" : "unknown");
    fprintf(out, "\"toolchain\":\"%s\",\"platform\":\"%s\",\"clock\":\"monotonic-ns\",",
            source == AI_SOURCE_QNX_HARDWARE || source == AI_SOURCE_QNX_QEMU || source == AI_SOURCE_QNX_UNKNOWN
                ? "qcc / QNX SDP 8.0"
                : "C11 portable simulator",
            platform_name());
    fprintf(out,
            "\"seed\":%llu,\"config\":{\"period_ns\":%llu,\"deadline_ns\":%llu,"
            "\"jobs\":%u,\"stall_job\":%u,\"stall_ns\":%llu,\"timeout_ns\":%llu,"
            "\"queue_capacity\":%u,\"work_ns\":%llu,\"service_ns\":%llu,\"handoff_ns\":%llu,\"warmup\":%u},",
            (unsigned long long)config->seed, (unsigned long long)config->period_ns,
            (unsigned long long)config->deadline_ns, config->jobs, config->stall_job,
            (unsigned long long)config->stall_ns, (unsigned long long)config->timeout_ns,
            config->queue_capacity, (unsigned long long)config->work_ns,
            (unsigned long long)config->service_ns, (unsigned long long)config->handoff_ns, config->warmup);
    fputs("\"scheduling\":{\"requested\":\"fixed-priority\",\"observed\":", out);
    json_string(out, summary->scheduling_policy[0] ? summary->scheduling_policy : "unknown");
    fprintf(out, ",\"priority\":%d,\"note\":", summary->scheduling_priority);
    json_string(out, summary->scheduling_note);
    fputs("},\"software_revision\":\"local\"}\n", out);

    for (size_t i = 0; i < job_count; ++i) {
        const ai_job* job = &jobs[i];
        fprintf(out,
                "{\"type\":\"job\",\"job_id\":%u,\"planned_release_ns\":%llu,"
                "\"actual_start_ns\":%llu,\"finish_ns\":%llu,\"deadline_ns\":%llu,"
                "\"response_ns\":%lld,\"slack_ns\":%lld,\"ipc_start_ns\":%llu,"
                "\"ipc_return_ns\":%llu,\"preview_complete_ns\":%llu,"
                "\"preview_age_ns\":%llu,\"queue_depth\":%d,\"request_id\":%d,"
                "\"status\":\"%s\",\"queue_status\":\"%s\",\"ipc_status\":\"%s\","
                "\"error_code\":%d,\"measured\":%s}\n",
                job->job_id, (unsigned long long)job->planned_release_ns,
                (unsigned long long)job->actual_start_ns, (unsigned long long)job->finish_ns,
                (unsigned long long)job->deadline_abs_ns, (long long)job->response_ns,
                (long long)job->slack_ns, (unsigned long long)job->ipc_start_ns,
                (unsigned long long)job->ipc_return_ns,
                (unsigned long long)job->preview_complete_ns,
                (unsigned long long)job->preview_age_ns, job->queue_depth, job->request_id,
                ai_job_status_name(job->status), ai_queue_status_name(job->queue_status),
                ai_ipc_status_name(job->ipc_status), job->error_code, job->measured ? "true" : "false");
    }

    for (size_t i = 0; i < service_count; ++i) {
        const ai_service* service = &services[i];
        if (service->received_ns == 0 && service->reply_ns == 0) continue;
        fprintf(out,
                "{\"type\":\"service\",\"job_id\":%u,\"request_id\":%d,"
                "\"received_ns\":%llu,\"delay_start_ns\":%llu,\"delay_end_ns\":%llu,"
                "\"reply_ns\":%llu,\"outcome\":\"%s\"}\n",
                service->job_id, service->request_id,
                (unsigned long long)service->received_ns,
                (unsigned long long)service->delay_start_ns,
                (unsigned long long)service->delay_end_ns,
                (unsigned long long)service->reply_ns,
                ai_ipc_status_name(service->outcome));
    }

    fprintf(out,
            "{\"type\":\"summary\",\"scheduled\":%u,\"completed\":%u,\"late\":%u,"
            "\"skipped\":%u,\"unknown\":%u,\"timeouts\":%u,\"preview_drops\":%u,"
            "\"max_queue_depth\":%u,\"stall_triggered\":%s,\"measured\":%u,"
            "\"median_response_ns\":%llu,\"p95_response_ns\":%llu,"
            "\"p99_response_ns\":%llu,\"max_response_ns\":%llu,\"worst_slack_ns\":%lld,"
            "\"longest_failure_run\":%u,\"experiment_status\":\"%s\"}\n",
            summary->scheduled, summary->completed, summary->late, summary->skipped,
            summary->unknown, summary->timeouts, summary->preview_drops,
            summary->max_queue_depth, summary->stall_triggered ? "true" : "false",
            summary->measured, (unsigned long long)summary->median_response_ns,
            (unsigned long long)summary->p95_response_ns,
            (unsigned long long)summary->p99_response_ns,
            (unsigned long long)summary->max_response_ns, (long long)summary->worst_slack_ns,
            summary->longest_failure_run, summary->experiment_status);

    if (fclose(out) != 0) {
        snprintf(error, error_size, "failed to flush output");
        return 0;
    }
    return 1;
}
