#include "afterimage.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int resolve_backend(ai_config* config, char* error, size_t error_size) {
    const int qnx_available = qnx_backend_available();
    if (config->backend == AI_BACKEND_AUTO) {
        if (qnx_available) {
            config->backend = AI_BACKEND_QNX;
        } else {
            if (config->target_declared) {
                snprintf(error, error_size,
                         "--target was supplied, but this build has no QNX backend. Build on QNX 8.0 or use --backend portable.");
                return 0;
            }
            config->backend = AI_BACKEND_PORTABLE;
        }
    }
    if (config->backend == AI_BACKEND_QNX && !qnx_available) {
        snprintf(error, error_size,
                 "QNX backend is unavailable in this build. Rebuild on QNX 8.0 with qcc, or use --backend portable for the labelled synthetic simulator.");
        return 0;
    }
    if (config->backend == AI_BACKEND_PORTABLE) {
        config->source = AI_SOURCE_SYNTHETIC;
    } else if (config->target == AI_TARGET_QEMU) {
        config->source = AI_SOURCE_QNX_QEMU;
    } else if (config->target == AI_TARGET_HARDWARE) {
        config->source = AI_SOURCE_QNX_HARDWARE;
    } else {
        config->source = AI_SOURCE_QNX_UNKNOWN;
    }
    return 1;
}

static int has_arg(int argc, char** argv, const char* flag) {
    for (int i = 1; i < argc; ++i) {
        if (strcmp(argv[i], flag) == 0) return 1;
    }
    return 0;
}

int main(int argc, char** argv) {
    if (has_arg(argc, argv, "--help") || has_arg(argc, argv, "-h")) {
        ai_print_help(argv[0]);
        return 0;
    }
    if (has_arg(argc, argv, "--version")) {
        printf("afterimage-run %s schema %s\n", AI_VERSION, AI_SCHEMA);
        return 0;
    }

    ai_config config;
    char error[256] = {0};
    if (!ai_config_parse(&config, argc, argv, error, sizeof(error))) {
        fprintf(stderr, "afterimage-run: %s\n", error[0] ? error : "invalid configuration");
        return 2;
    }

    if (!resolve_backend(&config, error, sizeof(error))) {
        fprintf(stderr, "afterimage-run: %s\n", error);
        return 2;
    }

    ai_job* jobs = (ai_job*)calloc(config.jobs, sizeof(ai_job));
    ai_service* services = (ai_service*)calloc(config.jobs, sizeof(ai_service));
    if (!jobs || !services) {
        fprintf(stderr, "afterimage-run: out of memory\n");
        free(jobs);
        free(services);
        return 2;
    }

    ai_summary summary;
    memset(&summary, 0, sizeof(summary));
    int ran = 0;
    if (config.backend == AI_BACKEND_QNX) {
        ran = ai_run_qnx(&config, jobs, config.jobs, services, config.jobs, &summary, error,
                         sizeof(error));
    } else {
        ran = ai_run_portable(&config, jobs, config.jobs, services, config.jobs, &summary, error,
                              sizeof(error));
    }
    if (!ran) {
        fprintf(stderr, "afterimage-run: %s\n", error[0] ? error : "experiment failed");
        free(jobs);
        free(services);
        return 2;
    }

    /* Attach preview observations after all threads have stopped. */
    for (uint32_t i = 0; i < config.jobs; ++i) {
        if (services[i].reply_ns > 0) {
            jobs[i].preview_complete_ns = services[i].reply_ns;
            if (services[i].reply_ns >= jobs[i].planned_release_ns) {
                jobs[i].preview_age_ns = services[i].reply_ns - jobs[i].planned_release_ns;
            }
        }
    }

    if (!ai_write_trace(&config, jobs, config.jobs, services, config.jobs, &summary,
                        config.out_path, config.source, error, sizeof(error))) {
        fprintf(stderr, "afterimage-run: %s\n", error[0] ? error : "cannot write trace");
        free(jobs);
        free(services);
        return 2;
    }

    printf(
        "{\"run\":\"%s\",\"source\":\"%s\",\"pair_id\":\"%s\",\"jobs\":%u,"
        "\"late\":%u,\"skipped\":%u,\"timeouts\":%u,\"preview_drops\":%u,"
        "\"max_queue_depth\":%u,\"median_response_ns\":%llu,\"p95_response_ns\":%llu,"
        "\"p99_response_ns\":%llu,\"worst_slack_ns\":%lld,\"experiment_status\":\"%s\","
        "\"out\":\"%s\"}\n",
        ai_mode_name(config.mode), ai_source_name(config.source), config.pair_id, config.jobs,
        summary.late, summary.skipped, summary.timeouts, summary.preview_drops,
        summary.max_queue_depth, (unsigned long long)summary.median_response_ns,
        (unsigned long long)summary.p95_response_ns,
        (unsigned long long)summary.p99_response_ns, (long long)summary.worst_slack_ns,
        summary.experiment_status, config.out_path);

    free(jobs);
    free(services);
    return strcmp(summary.experiment_status, "inconclusive") == 0 ? 1 : 0;
}
