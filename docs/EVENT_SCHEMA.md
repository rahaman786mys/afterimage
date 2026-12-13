# EVENT_SCHEMA — afterimage.trace/v1

The wire format is **NDJSON**: one JSON object per line. The canonical JSON Schema is `schema/afterimage-trace.schema.json`.

## Order

1. one `run` header
2. N `job` records (one per scheduled release, including skipped)
3. optional `service` records (one per request that reached the service)
4. optional `summary`

Timestamps are integer nanoseconds relative to the first planned release. They are not absolute clock values and must not be compared across unrelated runs.

## run

```json
{
  "type": "run",
  "schema": "afterimage.trace/v1",
  "run_id": "demo01-sync-1",
  "pair_id": "demo01",
  "mode": "sync",
  "source": "SYNTHETIC",
  "environment": "portable-simulator",
  "qnx_version": null,
  "backend": "portable",
  "target": "unknown",
  "target_source": "unknown",
  "toolchain": "C11 portable simulator",
  "platform": "Windows",
  "clock": "monotonic-ns",
  "seed": 1,
  "config": {
    "period_ns": 10000000,
    "deadline_ns": 8000000,
    "jobs": 400,
    "stall_job": 160,
    "stall_ns": 80000000,
    "timeout_ns": 250000000,
    "queue_capacity": 4,
    "work_ns": 2000000,
    "service_ns": 1000000,
    "handoff_ns": 50000,
    "warmup": 0
  },
  "scheduling": {
    "requested": "fixed-priority",
    "observed": "modeled",
    "priority": -1,
    "note": "virtual scheduler; not a kernel observation"
  },
  "software_revision": "local"
}
```

`source` is one of `SYNTHETIC`, `PORTABLE_HOST`, `QNX_QEMU`, `QNX_HARDWARE`, `QNX_UNKNOWN`. `backend` is `auto`, `portable` or `qnx`; `target` is `unknown`, `qemu` or `hardware`; `target_source` is `user-declared`, `detected` or `unknown`. A QNX source with an unknown target is intentionally not promoted to QEMU or hardware.

## job

```json
{
  "type": "job",
  "job_id": 160,
  "planned_release_ns": 1600000000,
  "actual_start_ns": 1600000000,
  "finish_ns": 1683020000,
  "deadline_ns": 1608000000,
  "response_ns": 83020000,
  "slack_ns": -75020000,
  "ipc_start_ns": 1602000000,
  "ipc_return_ns": 1683020000,
  "preview_complete_ns": 1683020000,
  "preview_age_ns": 83020000,
  "queue_depth": 0,
  "request_id": 160,
  "status": "late",
  "queue_status": "not_applicable",
  "ipc_status": "ok",
  "error_code": 0,
  "measured": true
}
```

Statuses:

- `on_time`, `late` — the worker completed and the deadline comparison is defined.
- `skipped` — the release arrived while the worker was still busy/blocked; no catch-up. `measured` is false.
- `unknown` — telemetry is missing; do not treat as a miss.
- `error` — an error was recorded without a useful completion.

`queue_status`: `not_applicable`, `accepted`, `dropped`.
`ipc_status`: `not_applicable`, `ok`, `timeout`, `error`.

## service

```json
{
  "type": "service",
  "job_id": 160,
  "request_id": 160,
  "received_ns": 1602020000,
  "delay_start_ns": 1602020000,
  "delay_end_ns": 1682020000,
  "reply_ns": 1683020000,
  "outcome": "ok"
}
```

A service record is evidence that the request reached the service. A dropped queued preview has no service record and `queue_status: "dropped"`.

## summary

Optional convenience record emitted by the native engine. The Studio recomputes metrics from job records and uses the summary only for cross-check warnings.

## Validation rules enforced by the importer

- schema must be exactly `afterimage.trace/v1`
- max 1,000,000 lines
- exactly one run header
- exactly `config.jobs` job records; unique ids in range
- non-negative timestamps; finish ≥ start when finish exists
- known status/queue/IPC enums
- service records unique per job; reply ≥ receive
- imported source is preserved; never upgraded
