# QNX 8.0 integration

> **Status: QNX CROSS-COMPILED and QNX 8.0 QEMU EXECUTED (x86_64). Hardware pending.** QNX SDP 8.0.6 (`qcc` 12.2.0) cross-compiled the engine, and it ran on QNX 8.0 under QEMU 11.1.0. Raw `QNX_QEMU` traces, the ELF header, build log and serial capture are in [`evidence/qnx/`](../evidence/qnx/). Synthetic fixtures remain synthetic; hardware timing is not claimed.

## What the native engine actually does

`native/qnx/qnx_engine.c` implements one process with:

- a **service thread** that creates a channel with `ChannelCreate(0)`, waits with `MsgReceive`, applies the controlled delay, and replies with `MsgReply`;
- a **worker thread** that performs absolute periodic releases, work, then `MsgSend`;
- in queued mode, a **sender thread** that pops a bounded SPSC queue and performs the `MsgSend`;
- a **bounded queue** (`native/src/spsc.c`) with acquire/release indices and no unbounded allocation on the measured path;
- preallocated job/service records; NDJSON is written after all threads join.

It does **not** claim process isolation: all three threads are in one process.

## Timeout semantics

The worker calls:

```c
uint64_t timeout = config->timeout_ns;
TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY,
             NULL, &timeout, NULL);
MsgSend(coid, &request, sizeof request, &reply, sizeof reply);
```

QNX 8.0 C Library Reference:

- `MsgSend` blocks in `STATE_SEND` until received, then `STATE_REPLY` until reply.
- The table for `TimerTimeout` maps `MsgSend*` to `_NTO_TIMEOUT_SEND` **or** `_NTO_TIMEOUT_REPLY`; to bound both states, specify both.
- `notify == NULL` implies `SIGEV_UNBLOCK`; the blocked call returns `ETIMEDOUT`.
- The timer is one-shot and is removed when the kernel call returns.
- `ChannelCreate(0)` avoids `_NTO_CHF_UNBLOCK`. With that flag, a server can own unblocking and the client timeout would not behave as a simple `ETIMEDOUT`.

Sources:

- https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html
- https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/t/timertimeout.html
- https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/ipc_Priority_inheritance_messages.html

## Scheduling evidence

Backend selection is explicit. `auto` selects native QNX only in a QNX build and portable otherwise; explicit QNX never silently falls back. `--target qemu|hardware|unknown` controls the source label, so a native run without a declared target is recorded as `QNX_UNKNOWN`, not QEMU.

The worker reads actual scheduling with:

```c
struct sched_param param;
int policy = SchedGet(0, 0, &param);
```

The observed policy and priority are written into the run metadata. Requested values are not presented as observed.

## Absolute releases and overrun policy

Each release is `origin + i × period`. The worker tracks the previous finish. If the next planned release is earlier than the previous finish, the job is recorded as `skipped`. No catch-up burst is generated. This is a deliberate experiment policy, not a kernel guarantee.

## What the QNX trace contains

- `run`: QNX version, toolchain, platform, clock, seed, config, actual scheduling.
- `job`: release/start/finish/deadline, response, slack, IPC window, queue status/depth, status.
- `service`: receive, delay start/end, reply.
- `summary`: counts and distributions.

The schema is identical to the portable backend, so the Studio can import both. The source field is `QNX_QEMU`, `QNX_HARDWARE` or `QNX_UNKNOWN`; the UI shows it.

## Build and run

```bash
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include \
  native/src/main.c native/src/config.c native/src/portable.c \
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c \
  -o afterimage-run

./afterimage-run --mode sync --backend qnx --target qemu --pair-id qnx01 \
  --period-us 10000 --deadline-us 8000 --jobs 400 \
  --stall-job 160 --stall-ms 80 --out sync.ndjson

./afterimage-run --mode queued --backend qnx --target qemu --pair-id qnx01 \
  --stall-job 160 --stall-ms 80 --queue-capacity 4 --out queued.ndjson
```

## Evidence map for reviewers

| Claim | File / function |
|---|---|
| QNX message passing | `native/qnx/qnx_engine.c` — `service_thread`, `timed_send` |
| Both blocking states bounded | `TimerTimeout(_NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, …)` |
| Native channel/service | `ChannelCreate(0)`, `MsgReceive`, `MsgReply` |
| Actual scheduling recorded | `sync_worker`, `queued_worker` — `SchedGet` |
| Bounded decoupling | `native/src/spsc.c`, `queued_worker`, `sender_thread` |
| Same schema as host demo | `schema/afterimage-trace.schema.json`, `native/src/telemetry.c` |
| Synthetic data is labelled | `native/src/telemetry.c` (`source`), `web/src/components/ui.tsx` |

## Open risks

- `clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, …)` is used for absolute releases; verify wake latency on the target.
- `busy_work_ns` uses `clock_gettime` in a loop; measure its overhead on the target.
- The service is a single thread; no multi-threaded resource-manager behaviour is claimed.
- The QNX QEMU trace is captured in `evidence/qnx/`; reviewers should treat QNX hardware performance as unmeasured until a hardware run is attached.
