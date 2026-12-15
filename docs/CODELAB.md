# Codelab — Move a blocking preview off a QNX periodic worker

**Estimated time:** 45–60 minutes  
**Level:** intermediate real-time / QNX  
**Prerequisites:** QNX SDP 8.0, a QNX target (hardware or QEMU), a terminal, and the AFTERIMAGE repository. No QNX SDK is needed to run the labelled synthetic examples.

## What you will learn

- How synchronous `MsgSend` blocks a client in `SEND` or `REPLY`.
- How to measure a deadline with `CLOCK_MONOTONIC`.
- Why absolute releases and an explicit overrun policy matter.
- How to bound IPC wait with `TimerTimeout`.
- How a bounded queue protects a worker and what it costs.

## 1. Build the host tool

```bash
cmake -S native -B native/build -G Ninja
cmake --build native/build
./native/build/afterimage-run --help
```

The portable backend is a deterministic simulator. It is labelled `SYNTHETIC`; it is **not** QNX evidence.

## 2. Establish the baseline

The worker releases every 10 ms with an 8 ms relative deadline. It performs 2 ms of work, then sends a preview request. A normal reply takes 1 ms. Worst case before the stall is 3 ms.

```bash
./native/build/afterimage-run \
  --mode sync --pair-id baseline \
  --period-us 10000 --deadline-us 8000 --jobs 400 \
  --stall-ms 0 --out baseline.ndjson
```

Open the summary. The late count should be zero.

## 3. Introduce the controlled stall

Request 160 triggers an 80 ms delay inside the preview service. The worker is blocked. Absolute releases continue; the worker cannot start them. AFTERIMAGE records the late job and the skipped releases separately.

```bash
./native/build/afterimage-run \
  --mode sync --pair-id incident \
  --stall-job 160 --stall-ms 80 --out sync.ndjson
```

You should see **1 late job** and **8 skipped releases** in the bundled configuration.

## 4. Read the record

Each job line has `planned_release_ns`, `actual_start_ns`, `finish_ns`, `deadline_ns`, `response_ns`, `slack_ns`, `status`, and `ipc_status`.

- A late job has `slack_ns < 0`.
- A skipped release has `status: "skipped"` and `measured: false`.
- A timeout has `ipc_status: "timeout"`.

Do not count a skipped release as a slow job. It never ran.

## 5. Implement bounded decoupling

The queued worker performs the same work, then pushes the job id into a fixed-capacity SPSC ring. A sender thread pops and performs `MsgSend`. The worker never waits for the reply.

```bash
./native/build/afterimage-run \
  --mode queued --pair-id incident \
  --stall-job 160 --stall-ms 80 --queue-capacity 4 \
  --out queued.ndjson
```

The worker should meet every deadline. The preview ring should fill and drop four requests. That is the trade-off, not a hidden success.

## 6. Run it on QNX

On a QNX 8.0 host:

```bash
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include \
  native/src/main.c native/src/config.c native/src/portable.c \
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c \
  -o afterimage-run
```

Copy the binary to the target (or QEMU image), then run the same commands. The run header will say `QNX_QEMU`, `QNX_HARDWARE` or `QNX_UNKNOWN` and record the actual scheduling policy with `SchedGet`.

## 7. Verify the timeout semantics

The engine calls:

```c
uint64_t timeout = config->timeout_ns;
TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY,
             NULL, &timeout, NULL);
MsgSend(coid, &request, sizeof request, &reply, sizeof reply);
```

`_NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY` covers both blocking states. `NULL` notify implies `SIGEV_UNBLOCK`; the call returns `ETIMEDOUT`. The channel is created with `ChannelCreate(0)` so `_NTO_CHF_UNBLOCK` does not move timeout ownership to the server.

## 8. Import into AFTERIMAGE

```bash
npm install
npm run dev
```

Open Studio → Experiment → **Import a captured pair**. Select `sync.ndjson` and `queued.ndjson` with the same pair id. The importer preserves provenance. Click the coral gap at job 160 to inspect the paired records.

## 9. Exercises

1. Set queue capacity to 2 and explain the change in drops.
2. Set the stall to 300 ms with a 250 ms timeout and inspect the synchronous timeout path.
3. Set the deadline to 5 ms and find the first workload where the queued worker still misses.
4. Add a property that fails when preview age exceeds a chosen bound. The Policy Builder and `verify:trace` already evaluate `maxPreviewAgeMs` and timing-policy verdicts; only custom domain-specific properties are future work.

## 10. Cleanup

```bash
rm -f sync.ndjson queued.ndjson baseline.ndjson
```

Stop the dev server. No system-wide scheduling or timer settings were changed.

## Knowledge check

- Why is a skipped release not the same as a late job?
- Why must the timeout cover both `SEND` and `REPLY`?
- What does queue depth tell you that worker response does not?
- What does the queued result *not* prove?

## Troubleshooting

- **No late job in sync:** check `--stall-ms 80`, `--stall-job 160`, and that `--jobs` is greater than 160.
- **Queued has no drops:** increase the stall or reduce `--queue-capacity`.
- **`qcc` not found:** source the QNX SDP environment (`qnxsdp-env.sh`).
- **Import rejects pair:** both files must declare the same `pair_id` and job count.

## Next

Read [`QNX_INTEGRATION.md`](QNX_INTEGRATION.md) and [`METHOD.md`](METHOD.md). The repository's `docs/LIMITATIONS.md` lists what this experiment does not prove.
