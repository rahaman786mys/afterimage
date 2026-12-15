# ARCHITECTURE

## Components

```
afterimage/
  native/            C11 experiment engine
    include/         shared contract
    src/             config, portable simulator, telemetry, analysis, CLI
    qnx/             real QNX 8.0 engine (threads + message passing)
    tests/           C tests (queue, config, metrics)
  web/               React 19 + TypeScript strict + Vite
    src/analysis/    one trace analysis implementation
    src/visualization/ signature stroke, timeline, charts
    src/studio/      Studio workspace
    src/pages/       website, docs, evidence
  schema/            JSON/NDJSON contract
  fixtures/          synthetic examples
  tools/             analysis CLI, fixture generation, QA
  docs/              research, schema, codelab, limits
```

## Data flow

```
native engine ── NDJSON ──> web import / bundled fixtures
                         └> analysis (jobs, metrics, provenance)
                              ├> paired stroke (sync vs queued)
                              ├> timeline + inspector
                              ├> comparison + evidence report
                              └> JSON / CSV / print export
```

The website and Studio read the same fixture files. No server is required after build.

## Native engine

- **Sync mode:** one worker thread. Absolute periodic releases. At each release it performs bounded work, then `MsgSend` to the preview service with `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &timeout, NULL)`. A late release is skipped, not caught up.
- **Queued mode:** worker thread + sender thread. The worker performs the same work, then a bounded SPSC enqueue. The sender blocks in `MsgSend`; the worker never does. Drops and depth are measured.
- **Service:** one thread, `ChannelCreate(0)` + `MsgReceive` + `MsgReply`. A configured request triggers a controlled delay. `_NTO_CHF_UNBLOCK` is intentionally not set, so `MsgSend` is unblocked by the kernel timeout with `ETIMEDOUT`.
- **Telemetry:** preallocated arrays; no console, JSON or disk in the measured path. NDJSON written after threads join.
- **Scheduling:** actual policy/priority read with `SchedGet`/`pthread_getschedparam`; requested values are not presented as observed.
- **Portable backend:** deterministic C11 discrete-event simulator. Source category `SYNTHETIC`. It exists so the product can be run and tested without QNX; it is not QNX evidence.

## Timing definitions

All timestamps are integer nanoseconds relative to the first planned release.

- response = finish − planned_release
- start lateness = actual_start − planned_release
- slack = planned_release + relative_deadline − finish
- missed = slack < 0; slack == 0 is on time
- preview age = preview_complete − planned_release
- failure rate denominator = measured (non-skipped, known) jobs

Percentiles use nearest-rank on sorted finite values: rank = ceil(p × n), 1-based.

## Provenance

The run line carries `source` (`SYNTHETIC`, `PORTABLE_HOST`, `QNX_QEMU`, `QNX_HARDWARE`, `QNX_UNKNOWN`). Every view renders a provenance chip. Imported traces keep their declared source; the importer may warn but never silently upgrade it.

## Signature visualization

- One original continuous path is sampled into `jobs` equal arc-length segments.
- On-time: normal stroke.
- Late: segment omitted, coral deadline marker at segment midpoint.
- Skipped: amber dotted segment.
- Unknown/missing: neutral gray segment.
- Two copies offset by a small vector create the "afterimage" effect.
- Clicking a segment selects the job index in both runs, seeks the timeline to the job, and fills the inspector from the same records.

## Security and reliability

- Strict trace validation: bounded file size, max records, finite integers, monotonic per-job fields, known enum values, no code execution.
- Imported strings rendered as text, never HTML.
- CSV cells beginning with `= + - @` are prefixed with `'`.
- No uploads; all parsing is local.
- Reports include provenance, method, limitations and input SHA-256 when available.
