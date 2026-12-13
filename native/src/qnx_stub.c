#include "afterimage.h"

#include <stdio.h>

int qnx_backend_available(void) { return 0; }

int ai_run_qnx(const ai_config* config, ai_job* jobs, size_t jobs_capacity,
               ai_service* services, size_t services_capacity,
               ai_summary* summary, char* error, size_t error_size) {
    (void)config;
    (void)jobs;
    (void)jobs_capacity;
    (void)services;
    (void)services_capacity;
    (void)summary;
    snprintf(error, error_size,
             "QNX backend is not available in this build. Rebuild on QNX 8.0 with qcc, or use --backend portable for the labelled synthetic simulator.");
    return 0;
}
