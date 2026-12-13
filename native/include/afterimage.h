#ifndef AFTERIMAGE_H
#define AFTERIMAGE_H

#include <stddef.h>
#include <stdint.h>
#include <stdatomic.h>

#define AI_SCHEMA "afterimage.trace/v1"
#define AI_VERSION "1.0.0"

typedef enum {
    AI_MODE_SYNC = 0,
    AI_MODE_QUEUED = 1
} ai_mode;

typedef enum {
    AI_SOURCE_SYNTHETIC = 0,
    AI_SOURCE_PORTABLE_HOST = 1,
    AI_SOURCE_QNX_QEMU = 2,
    AI_SOURCE_QNX_HARDWARE = 3,
    AI_SOURCE_QNX_UNKNOWN = 4
} ai_source;

typedef enum {
    AI_BACKEND_AUTO = 0,
    AI_BACKEND_PORTABLE = 1,
    AI_BACKEND_QNX = 2
} ai_backend;

typedef enum {
    AI_TARGET_UNKNOWN = 0,
    AI_TARGET_QEMU = 1,
    AI_TARGET_HARDWARE = 2
} ai_target;

typedef enum {
    AI_JOB_UNKNOWN = 0,
    AI_JOB_ON_TIME = 1,
    AI_JOB_LATE = 2,
    AI_JOB_SKIPPED = 3,
    AI_JOB_ERROR = 4
} ai_job_status;

typedef enum {
    AI_QUEUE_NA = 0,
    AI_QUEUE_ACCEPTED = 1,
    AI_QUEUE_DROPPED = 2
} ai_queue_status;

typedef enum {
    AI_IPC_NA = 0,
    AI_IPC_OK = 1,
    AI_IPC_TIMEOUT = 2,
    AI_IPC_ERROR = 3
} ai_ipc_status;

typedef struct {
    ai_mode mode;
    uint64_t period_ns;
    uint64_t deadline_ns;
    uint32_t jobs;
    uint32_t stall_job;
    uint64_t stall_ns;
    uint64_t timeout_ns;
    uint32_t queue_capacity;
    uint64_t work_ns;
    uint64_t service_ns;
    uint64_t handoff_ns;
    uint32_t warmup;
    uint64_t seed;
    char pair_id[64];
    char out_path[1024];
    ai_source source;
    ai_backend backend;
    ai_target target;
    int target_declared;
} ai_config;

typedef struct {
    uint32_t job_id;
    uint64_t planned_release_ns;
    uint64_t actual_start_ns;
    uint64_t finish_ns;
    uint64_t deadline_abs_ns;
    int64_t response_ns;
    int64_t slack_ns;
    uint64_t ipc_start_ns;
    uint64_t ipc_return_ns;
    uint64_t preview_complete_ns;
    uint64_t preview_age_ns;
    int32_t queue_depth;
    int32_t request_id;
    ai_job_status status;
    ai_queue_status queue_status;
    ai_ipc_status ipc_status;
    int32_t error_code;
    uint8_t measured;
} ai_job;

typedef struct {
    uint32_t job_id;
    int32_t request_id;
    uint64_t received_ns;
    uint64_t delay_start_ns;
    uint64_t delay_end_ns;
    uint64_t reply_ns;
    ai_ipc_status outcome;
} ai_service;

typedef struct {
    uint32_t scheduled;
    uint32_t completed;
    uint32_t late;
    uint32_t skipped;
    uint32_t unknown;
    uint32_t timeouts;
    uint32_t preview_drops;
    uint32_t max_queue_depth;
    uint32_t stall_triggered;
    uint32_t measured;
    uint64_t median_response_ns;
    uint64_t p95_response_ns;
    uint64_t p99_response_ns;
    uint64_t max_response_ns;
    int64_t worst_slack_ns;
    uint32_t longest_failure_run;
    char experiment_status[32];
    char scheduling_policy[32];
    int scheduling_priority;
    char scheduling_note[64];
} ai_summary;

void ai_config_defaults(ai_config* config);
int ai_config_parse(ai_config* config, int argc, char** argv, char* error, size_t error_size);
void ai_print_help(const char* program);
const char* ai_mode_name(ai_mode mode);
const char* ai_source_name(ai_source source);
const char* ai_backend_name(ai_backend backend);
const char* ai_target_name(ai_target target);
const char* ai_job_status_name(ai_job_status status);
const char* ai_queue_status_name(ai_queue_status status);
const char* ai_ipc_status_name(ai_ipc_status status);

uint64_t ai_now_ns(void);

int ai_run_portable(const ai_config* config, ai_job* jobs, size_t jobs_capacity,
                    ai_service* services, size_t services_capacity,
                    ai_summary* summary, char* error, size_t error_size);

int qnx_backend_available(void);

int ai_run_qnx(const ai_config* config, ai_job* jobs, size_t jobs_capacity,
               ai_service* services, size_t services_capacity,
               ai_summary* summary, char* error, size_t error_size);

int ai_write_trace(const ai_config* config, const ai_job* jobs, size_t job_count,
                   const ai_service* services, size_t service_count,
                   const ai_summary* summary, const char* path, ai_source source,
                   char* error, size_t error_size);

void ai_compute_summary(const ai_config* config, const ai_job* jobs, size_t job_count,
                        const ai_service* services, size_t service_count,
                        ai_summary* summary);

/* Bounded single-producer/single-consumer queue used by the QNX engine. */
typedef struct {
    uint32_t* data;
    uint32_t capacity;
    _Atomic uint32_t head;
    _Atomic uint32_t tail;
} ai_spsc;

int ai_spsc_init(ai_spsc* queue, uint32_t capacity);
void ai_spsc_destroy(ai_spsc* queue);
int ai_spsc_push(ai_spsc* queue, uint32_t value); /* 1 accepted, 0 full */
int ai_spsc_pop(ai_spsc* queue, uint32_t* value); /* 1 popped, 0 empty */
uint32_t ai_spsc_depth(const ai_spsc* queue);

#endif
