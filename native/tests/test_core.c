#include "afterimage.h"

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int failures = 0;

#define CHECK(condition, message)                                            \
    do {                                                                     \
        if (!(condition)) {                                                  \
            fprintf(stderr, "FAIL: %s (%s:%d)\n", message, __FILE__, __LINE__); \
            ++failures;                                                      \
        }                                                                    \
    } while (0)

static void test_defaults(void) {
    ai_config config;
    ai_config_defaults(&config);
    CHECK(config.mode == AI_MODE_SYNC, "default mode");
    CHECK(config.period_ns == 10000000ULL, "default period");
    CHECK(config.deadline_ns == 8000000ULL, "default deadline");
    CHECK(config.jobs == 400, "default jobs");
    CHECK(config.stall_job == 160, "default stall job");
    CHECK(config.stall_ns == 80000000ULL, "default stall");
    CHECK(config.queue_capacity == 4, "default queue");
    CHECK(config.handoff_ns == 50000ULL, "default handoff");
    CHECK(config.backend == AI_BACKEND_AUTO, "default backend");
    CHECK(config.target == AI_TARGET_UNKNOWN, "default target");
    CHECK(strcmp(config.pair_id, "demo01") == 0, "default pair id");
}

static void test_parse(void) {
    ai_config config;
    char error[256] = {0};
    char* argv[] = {(char*)"afterimage-run", (char*)"--mode", (char*)"queued",
                    (char*)"--jobs", (char*)"24", (char*)"--period-us", (char*)"5000",
                    (char*)"--deadline-us", (char*)"4000", (char*)"--stall-ms", (char*)"10", (char*)"--stall-job", (char*)"10",
                    (char*)"--queue-capacity", (char*)"8", (char*)"--pair-id", (char*)"t1"};
    CHECK(ai_config_parse(&config, 17, argv, error, sizeof(error)) == 1, "valid parse");
    CHECK(config.mode == AI_MODE_QUEUED, "parsed queued");
    CHECK(config.jobs == 24, "parsed jobs");
    CHECK(config.period_ns == 5000000ULL, "parsed period");
    CHECK(config.queue_capacity == 8, "parsed queue");
    CHECK(strcmp(config.pair_id, "t1") == 0, "parsed pair");

    char* qnx[] = {(char*)"afterimage-run", (char*)"--backend", (char*)"qnx", (char*)"--target", (char*)"qemu"};
    CHECK(ai_config_parse(&config, 5, qnx, error, sizeof(error)) == 1, "parse qnx target");
    CHECK(config.backend == AI_BACKEND_QNX, "qnx backend");
    CHECK(config.source == AI_SOURCE_QNX_QEMU, "qnx target source");

    char* bad_target[] = {(char*)"afterimage-run", (char*)"--backend", (char*)"portable", (char*)"--target", (char*)"qemu"};
    CHECK(ai_config_parse(&config, 5, bad_target, error, sizeof(error)) == 0, "reject target on portable");

    char* handoff[] = {(char*)"afterimage-run", (char*)"--handoff-us", (char*)"200"};
    CHECK(ai_config_parse(&config, 3, handoff, error, sizeof(error)) == 1, "parse handoff");
    CHECK(config.handoff_ns == 200000ULL, "handoff value");
    CHECK(qnx_backend_available() == 0, "host reports no qnx backend");

    char* bad[] = {(char*)"afterimage-run", (char*)"--deadline-us", (char*)"12000"};
    CHECK(ai_config_parse(&config, 3, bad, error, sizeof(error)) == 0, "reject deadline > period");
}

static void test_spsc(void) {
    ai_spsc queue;
    CHECK(ai_spsc_init(&queue, 2) == 1, "queue init");
    CHECK(ai_spsc_push(&queue, 10) == 1, "push 10");
    CHECK(ai_spsc_push(&queue, 20) == 1, "push 20");
    CHECK(ai_spsc_push(&queue, 30) == 0, "reject full");
    uint32_t value = 0;
    CHECK(ai_spsc_pop(&queue, &value) == 1 && value == 10, "pop 10");
    CHECK(ai_spsc_depth(&queue) == 1, "depth 1");
    CHECK(ai_spsc_pop(&queue, &value) == 1 && value == 20, "pop 20");
    CHECK(ai_spsc_pop(&queue, &value) == 0, "empty");
    ai_spsc_destroy(&queue);
}

static void test_summary(void) {
    ai_config config;
    ai_config_defaults(&config);
    config.jobs = 3;
    ai_job jobs[3];
    memset(jobs, 0, sizeof(jobs));
    jobs[0].status = AI_JOB_ON_TIME;
    jobs[0].measured = 1;
    jobs[0].response_ns = 3000000;
    jobs[0].slack_ns = 5000000;
    jobs[0].finish_ns = 3000000;
    jobs[1].status = AI_JOB_LATE;
    jobs[1].measured = 1;
    jobs[1].response_ns = 9000000;
    jobs[1].slack_ns = -1000000;
    jobs[1].finish_ns = 9000000;
    jobs[1].ipc_status = AI_IPC_OK;
    jobs[2].status = AI_JOB_SKIPPED;
    jobs[2].measured = 0;

    ai_summary summary;
    memset(&summary, 0, sizeof(summary));
    ai_compute_summary(&config, jobs, 3, NULL, 0, &summary);
    CHECK(summary.scheduled == 3, "summary scheduled");
    CHECK(summary.completed == 2, "summary completed");
    CHECK(summary.late == 1, "summary late");
    CHECK(summary.skipped == 1, "summary skipped");
    CHECK(summary.measured == 2, "summary measured");
    CHECK(summary.median_response_ns == 3000000, "median");
    CHECK(summary.p95_response_ns == 9000000, "p95");
    CHECK(summary.worst_slack_ns == -1000000, "worst slack");
    CHECK(summary.longest_failure_run == 1, "failure run");
}

static void test_portable_sync(void) {
    ai_config config;
    ai_config_defaults(&config);
    config.jobs = 200;
    config.stall_job = 50;
    config.stall_ns = 80000000ULL;
    config.work_ns = 1000000ULL;
    config.service_ns = 500000ULL;
    ai_job* jobs = (ai_job*)calloc(config.jobs, sizeof(ai_job));
    ai_service* services = (ai_service*)calloc(config.jobs, sizeof(ai_service));
    CHECK(jobs && services, "portable alloc");
    if (!jobs || !services) return;
    ai_summary summary;
    memset(&summary, 0, sizeof(summary));
    char error[128] = {0};
    CHECK(ai_run_portable(&config, jobs, config.jobs, services, config.jobs, &summary, error,
                          sizeof(error)) == 1,
          "portable sync runs");
    CHECK(summary.scheduled == 200, "sync scheduled");
    CHECK(summary.late == 1, "sync one late job");
    CHECK(summary.skipped >= 2, "sync skipped releases");
    CHECK(summary.stall_triggered == 1, "sync stall triggered");
    CHECK(jobs[50].status == AI_JOB_LATE, "sync stall job late");
    CHECK(strcmp(summary.experiment_status, "complete") == 0, "sync complete");
    free(jobs);
    free(services);
}

static void test_portable_queued(void) {
    ai_config config;
    ai_config_defaults(&config);
    config.mode = AI_MODE_QUEUED;
    config.jobs = 200;
    config.stall_job = 50;
    config.stall_ns = 80000000ULL;
    config.work_ns = 1000000ULL;
    config.service_ns = 500000ULL;
    ai_job* jobs = (ai_job*)calloc(config.jobs, sizeof(ai_job));
    ai_service* services = (ai_service*)calloc(config.jobs, sizeof(ai_service));
    CHECK(jobs && services, "queued alloc");
    if (!jobs || !services) return;
    ai_summary summary;
    memset(&summary, 0, sizeof(summary));
    char error[128] = {0};
    CHECK(ai_run_portable(&config, jobs, config.jobs, services, config.jobs, &summary, error,
                          sizeof(error)) == 1,
          "portable queued runs");
    CHECK(summary.late == 0, "queued has no worker misses");
    CHECK(summary.preview_drops > 0, "queued records preview drops");
    CHECK(summary.max_queue_depth <= config.queue_capacity, "queue bounded");
    CHECK(summary.stall_triggered == 1, "queued stall triggered");
    free(jobs);
    free(services);
}

int main(void) {
    test_defaults();
    test_parse();
    test_spsc();
    test_summary();
    test_portable_sync();
    test_portable_queued();
    if (failures) {
        fprintf(stderr, "%d test(s) failed\n", failures);
        return 1;
    }
    printf("afterimage-core: all tests passed\n");
    return 0;
}

