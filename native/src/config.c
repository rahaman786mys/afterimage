#include "afterimage.h"

#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int parse_u64(const char* text, uint64_t* value) {
    if (!text || !*text || text[0] == '-') return 0;
    char* end = NULL;
    errno = 0;
    unsigned long long parsed = strtoull(text, &end, 10);
    if (errno != 0 || end == text || *end != '\0') return 0;
    *value = (uint64_t)parsed;
    return 1;
}

static int mul_u64(uint64_t left, uint64_t right, uint64_t* result) {
    if (left != 0 && right > UINT64_MAX / left) return 0;
    *result = left * right;
    return 1;
}

static void set_error(char* error, size_t size, const char* message) {
    if (error && size) snprintf(error, size, "%s", message);
}

void ai_config_defaults(ai_config* config) {
    memset(config, 0, sizeof(*config));
    config->mode = AI_MODE_SYNC;
    config->period_ns = 10ULL * 1000ULL * 1000ULL;
    config->deadline_ns = 8ULL * 1000ULL * 1000ULL;
    config->jobs = 400;
    config->stall_job = 160;
    config->stall_ns = 80ULL * 1000ULL * 1000ULL;
    config->timeout_ns = 250ULL * 1000ULL * 1000ULL;
    config->queue_capacity = 4;
    config->work_ns = 2ULL * 1000ULL * 1000ULL;
    config->service_ns = 1ULL * 1000ULL * 1000ULL;
    config->handoff_ns = 50ULL * 1000ULL;
    config->warmup = 0;
    config->seed = 1;
    config->source = AI_SOURCE_SYNTHETIC;
    config->backend = AI_BACKEND_AUTO;
    config->target = AI_TARGET_UNKNOWN;
    config->target_declared = 0;
    snprintf(config->pair_id, sizeof(config->pair_id), "demo01");
    snprintf(config->out_path, sizeof(config->out_path), "run.ndjson");
}

const char* ai_mode_name(ai_mode mode) {
    return mode == AI_MODE_QUEUED ? "queued" : "sync";
}

const char* ai_source_name(ai_source source) {
    switch (source) {
        case AI_SOURCE_PORTABLE_HOST: return "PORTABLE_HOST";
        case AI_SOURCE_QNX_QEMU: return "QNX_QEMU";
        case AI_SOURCE_QNX_HARDWARE: return "QNX_HARDWARE";
        case AI_SOURCE_QNX_UNKNOWN: return "QNX_UNKNOWN";
        default: return "SYNTHETIC";
    }
}

const char* ai_backend_name(ai_backend backend) {
    switch (backend) {
        case AI_BACKEND_PORTABLE: return "portable";
        case AI_BACKEND_QNX: return "qnx";
        default: return "auto";
    }
}

const char* ai_target_name(ai_target target) {
    switch (target) {
        case AI_TARGET_QEMU: return "qemu";
        case AI_TARGET_HARDWARE: return "hardware";
        default: return "unknown";
    }
}

const char* ai_job_status_name(ai_job_status status) {
    switch (status) {
        case AI_JOB_ON_TIME: return "on_time";
        case AI_JOB_LATE: return "late";
        case AI_JOB_SKIPPED: return "skipped";
        case AI_JOB_ERROR: return "error";
        default: return "unknown";
    }
}

const char* ai_queue_status_name(ai_queue_status status) {
    switch (status) {
        case AI_QUEUE_ACCEPTED: return "accepted";
        case AI_QUEUE_DROPPED: return "dropped";
        default: return "not_applicable";
    }
}

const char* ai_ipc_status_name(ai_ipc_status status) {
    switch (status) {
        case AI_IPC_OK: return "ok";
        case AI_IPC_TIMEOUT: return "timeout";
        case AI_IPC_ERROR: return "error";
        default: return "not_applicable";
    }
}

int ai_config_parse(ai_config* config, int argc, char** argv, char* error, size_t error_size) {
    ai_config_defaults(config);

    for (int i = 1; i < argc; ++i) {
        const char* key = argv[i];
        const char* value = (i + 1 < argc) ? argv[i + 1] : NULL;

        if (strcmp(key, "--mode") == 0) {
            if (!value) return set_error(error, error_size, "--mode requires sync or queued"), 0;
            if (strcmp(value, "sync") == 0) config->mode = AI_MODE_SYNC;
            else if (strcmp(value, "queued") == 0) config->mode = AI_MODE_QUEUED;
            else return set_error(error, error_size, "--mode must be sync or queued"), 0;
            ++i;
            continue;
        }

        if (strcmp(key, "--pair-id") == 0) {
            if (!value) return set_error(error, error_size, "--pair-id requires a value"), 0;
            snprintf(config->pair_id, sizeof(config->pair_id), "%s", value);
            ++i;
            continue;
        }

        if (strcmp(key, "--out") == 0) {
            if (!value) return set_error(error, error_size, "--out requires a path"), 0;
            snprintf(config->out_path, sizeof(config->out_path), "%s", value);
            ++i;
            continue;
        }

        if (strcmp(key, "--backend") == 0) {
            if (!value) return set_error(error, error_size, "--backend requires auto, portable or qnx"), 0;
            if (strcmp(value, "auto") == 0) {
                config->backend = AI_BACKEND_AUTO;
                config->source = AI_SOURCE_SYNTHETIC;
            } else if (strcmp(value, "portable") == 0) {
                config->backend = AI_BACKEND_PORTABLE;
                config->source = AI_SOURCE_SYNTHETIC;
            } else if (strcmp(value, "qnx") == 0) {
                config->backend = AI_BACKEND_QNX;
                config->source = AI_SOURCE_QNX_UNKNOWN;
            } else {
                return set_error(error, error_size, "--backend must be auto, portable or qnx"), 0;
            }
            ++i;
            continue;
        }

        if (strcmp(key, "--target") == 0) {
            if (!value) return set_error(error, error_size, "--target requires qemu, hardware or unknown"), 0;
            if (strcmp(value, "qemu") == 0) {
                config->target = AI_TARGET_QEMU;
                config->target_declared = 1;
            } else if (strcmp(value, "hardware") == 0) {
                config->target = AI_TARGET_HARDWARE;
                config->target_declared = 1;
            } else if (strcmp(value, "unknown") == 0) {
                config->target = AI_TARGET_UNKNOWN;
                config->target_declared = 0;
            } else {
                return set_error(error, error_size, "--target must be qemu, hardware or unknown"), 0;
            }
            ++i;
            continue;
        }

        uint64_t parsed = 0;
        if (strcmp(key, "--period-us") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || !mul_u64(parsed, 1000ULL, &config->period_ns)) {
                return set_error(error, error_size, "invalid --period-us"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--deadline-us") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || !mul_u64(parsed, 1000ULL, &config->deadline_ns)) {
                return set_error(error, error_size, "invalid --deadline-us"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--jobs") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || parsed > 200000ULL) return set_error(error, error_size, "invalid --jobs"), 0;
            config->jobs = (uint32_t)parsed;
            ++i;
            continue;
        }
        if (strcmp(key, "--stall-job") == 0) {
            if (!parse_u64(value, &parsed) || parsed > 200000ULL) return set_error(error, error_size, "invalid --stall-job"), 0;
            config->stall_job = (uint32_t)parsed;
            ++i;
            continue;
        }
        if (strcmp(key, "--stall-ms") == 0) {
            if (!parse_u64(value, &parsed) || parsed > 3600000ULL || !mul_u64(parsed, 1000000ULL, &config->stall_ns)) {
                return set_error(error, error_size, "invalid --stall-ms"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--timeout-ms") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || parsed > 3600000ULL || !mul_u64(parsed, 1000000ULL, &config->timeout_ns)) {
                return set_error(error, error_size, "invalid --timeout-ms"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--queue-capacity") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || parsed > 1000000ULL) return set_error(error, error_size, "invalid --queue-capacity"), 0;
            config->queue_capacity = (uint32_t)parsed;
            ++i;
            continue;
        }
        if (strcmp(key, "--work-us") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || !mul_u64(parsed, 1000ULL, &config->work_ns)) {
                return set_error(error, error_size, "invalid --work-us"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--service-us") == 0) {
            if (!parse_u64(value, &parsed) || parsed == 0 || !mul_u64(parsed, 1000ULL, &config->service_ns)) {
                return set_error(error, error_size, "invalid --service-us"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--handoff-us") == 0) {
            if (!parse_u64(value, &parsed) || !mul_u64(parsed, 1000ULL, &config->handoff_ns)) {
                return set_error(error, error_size, "invalid --handoff-us"), 0;
            }
            ++i;
            continue;
        }
        if (strcmp(key, "--warmup") == 0) {
            if (!parse_u64(value, &parsed) || parsed > 200000ULL) return set_error(error, error_size, "invalid --warmup"), 0;
            config->warmup = (uint32_t)parsed;
            ++i;
            continue;
        }
        if (strcmp(key, "--seed") == 0) {
            if (!parse_u64(value, &parsed) || parsed > 9007199254740991ULL) {
                return set_error(error, error_size, "invalid --seed"), 0;
            }
            config->seed = parsed;
            ++i;
            continue;
        }

        set_error(error, error_size, "unknown option");
        return 0;
    }

    if (config->deadline_ns > config->period_ns) {
        set_error(error, error_size, "deadline must not exceed the period");
        return 0;
    }
    if (config->work_ns >= config->period_ns) {
        set_error(error, error_size, "work must be shorter than the period");
        return 0;
    }
    if (config->service_ns >= config->period_ns) {
        set_error(error, error_size, "service must be shorter than the period");
        return 0;
    }
    if (config->handoff_ns >= config->period_ns) {
        set_error(error, error_size, "handoff must be shorter than the period");
        return 0;
    }
    if (config->backend == AI_BACKEND_PORTABLE && config->target_declared) {
        set_error(error, error_size, "--target is only valid with a QNX backend");
        return 0;
    }
    if (config->backend == AI_BACKEND_QNX) {
        config->source = config->target == AI_TARGET_QEMU
                             ? AI_SOURCE_QNX_QEMU
                             : config->target == AI_TARGET_HARDWARE ? AI_SOURCE_QNX_HARDWARE
                                                                    : AI_SOURCE_QNX_UNKNOWN;
    }
    if (config->stall_ns > 0 && config->stall_job >= config->jobs) {
        set_error(error, error_size, "stall-job must be inside the scheduled job range");
        return 0;
    }
    if (config->timeout_ns < config->deadline_ns) {
        set_error(error, error_size, "timeout must be at least the deadline");
        return 0;
    }
    if (config->warmup > config->jobs) {
        set_error(error, error_size, "warmup must not exceed the job count");
        return 0;
    }
    const uint64_t max_duration_ns = 86400ULL * 1000ULL * 1000ULL * 1000ULL;
    if (config->period_ns > 0 && (uint64_t)config->jobs > max_duration_ns / config->period_ns) {
        set_error(error, error_size, "experiment duration exceeds 24 hours");
        return 0;
    }
    if (config->pair_id[0] == '\0') {
        set_error(error, error_size, "pair id must not be empty");
        return 0;
    }
    for (const unsigned char* p = (const unsigned char*)config->pair_id; *p; ++p) {
        if (*p == '"' || *p == '\\' || *p < 0x20) {
            set_error(error, error_size, "pair id must not contain quotes, backslashes or control characters");
            return 0;
        }
    }
    return 1;
}

void ai_print_help(const char* program) {
    printf(
        "AFTERIMAGE native experiment engine %s\n"
        "Schema: %s\n\n"
        "Usage: %s [options]\n\n"
        "  --mode sync|queued       Architecture under test (default: sync)\n"
        "  --period-us N            Periodic release interval in microseconds (10000)\n"
        "  --deadline-us N          Relative deadline in microseconds (8000)\n"
        "  --jobs N                 Scheduled releases, no catch-up (400)\n"
        "  --stall-job N            Request index that triggers the service delay (160)\n"
        "  --stall-ms N             Controlled service delay in ms; 0 disables (80)\n"
        "  --timeout-ms N           MsgSend timeout for SEND and REPLY states (250)\n"
        "  --queue-capacity N       Bounded handoff capacity in queued mode (4)\n"
        "  --work-us N              Worker work per job in microseconds (2000)\n"
        "  --service-us N           Preview service work per request (1000)\n"
        "  --warmup N               Warm-up releases excluded from status (0)\n"
        "  --seed N                 Deterministic seed recorded in the trace (1)\n"
        "  --pair-id ID             Pairs the sync and queued runs (demo01)\n"
        "  --backend auto|portable|qnx  auto = qnx when built for QNX (auto)\n"
        "  --target qemu|hardware|unknown  target for explicit QNX execution (unknown)\n"
        "  --handoff-us N           Simulated SPSC handoff cost, portable mode (50)\n"
        "  --out PATH               NDJSON output path (run.ndjson)\n"
        "  --help                   Show this help\n"
        "  --version                Show the version\n\n"
        "Exit: 0 complete, 1 experiment inconclusive, 2 configuration/tool error.\n",
        AI_VERSION, AI_SCHEMA, program);
}
