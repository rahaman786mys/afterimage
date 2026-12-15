# Kernel trace evidence

AFTERIMAGE's native engine already records what it *observes* from user space
(`clock_gettime`, `SchedGet`, the IPC return values). This page describes the second,
independent source: a **QNX kernel trace** captured with `tracelogger` during the same
synchronous experiment, decoded with `traceprinter`, and aligned to the run's own records.

The point is narrow and verifiable: the kernel saw the same 392 request/response
sequences, and the two clocks agree to tens of microseconds.

## Capture

Inside the QNX 8.0 x86_64 QEMU target (`mkqnximage --type=qemu`, 2 vCPU, TCG):

```sh
tracelogger -s 10 -F2 -F3 -F7 -f /data/kernel.kev &
/usr/bin/afterimage-run-trace --mode sync ... --out /data/sync.ndjson &
wait $!
sleep 8
traceprinter -f /data/kernel.kev -o /data/kernel.txt
grep "pid:$ENGINE_PID" /data/kernel.txt | grep THREAD > /data/kernel-thread.txt
grep "pid:$ENGINE_PID" /data/kernel.txt | grep COMM   > /data/kernel-comm.txt
```

`-F2 -F3 -F7` disables the interrupt, process and system classes, keeping **THREAD**,
**COMM** and the kernel-call class. The system runs the instrumented kernel
(`procnto-smp-instr`) and `tracelogger` runs as root.

## Files

| File | What it holds |
|---|---|
| `evidence/qnx/kernel-header-qemu.txt` | traceprinter header: kernel version, cycle rate, trace dates |
| `evidence/qnx/kernel-thread-qemu.txt` | 5,322 THREAD events for the engine pid |
| `evidence/qnx/kernel-comm-qemu.txt` | 1,518 COMM events for the engine pid |
| `evidence/qnx/kernel-events.ndjson` | both streams merged, cycle counts converted to ns |
| `evidence/qnx/kernel-summary.json` | counts, provenance, correlation residuals, input hashes |
| `evidence/qnx/qemu-sync-trace.ndjson` | the run's NDJSON produced by the trace-enabled build |

The raw `.kev` is not committed (it is a build artefact of the codelab); the traceprinter
text and the summary carry the hashes and the decoded events.

## What the trace contains

```
TRACE_KERNEL_VERSION:: 2.8.0
TRACE_SYS_RELEASE::    8.0.0
TRACE_CPU_NUM::        2
TRACE_CYCLES_PER_SEC:: 2107441481
TRACE_DATE::           Mon Dec 14 14:43:53 2026
```

| Class | Event | Count |
|---|---|---:|
| THREAD | THRUNNING | 2,088 |
| THREAD | THREADY | 1,697 |
| THREAD | THREPLY | 733 |
| THREAD | THRECEIVE | 393 |
| THREAD | THNANOSLEEP | 391 |
| COMM | SND_MESSAGE | 392 |
| COMM | REC_MESSAGE | 392 |
| COMM | REPLY_MESSAGE | 729 |

The service is `tid 2` and the worker is `tid 3`: the trace shows the service in
`THRECEIVE` while waiting in `MsgReceive`, and the worker in `THREPLY` while waiting for the reply.
`REPLY_MESSAGE` is higher than 392 because thread 1 also receives replies; the correlation
below filters `REPLY_MESSAGE` attributed to the receiving worker `tid 3`.

## Correlation

`tools/kernel-trace.ts` pairs the ordered `SND → REC → REPLY` triples with the ordered
completed jobs from the run's NDJSON. The two timelines have different origins (cycle
counter since boot vs. monotonic clock since engine start), so it fits **one** offset —
the median of `trace_snd_ns − job.ipc_start_ns` — and reports the residuals:

| Metric | Value |
|---|---:|
| Completed jobs | 392 |
| Kernel request triples paired | 392 |
| Fitted offset | 22,375,452,478 ns |
| Residual median | **0 ns** |
| Residual p95 | 21,146 ns |
| Residual max | 70,014 ns |
| Residual min | −10,216 ns |

A single constant offset explains all 392 requests to within tens of microseconds. That is
the cross-validation: the user-space IPC timestamps and the kernel's own event timestamps
describe the same events.

## What this proves, and what it does not

**Proves**

- The kernel recorded `THREAD` state transitions and `COMM` message ordering for the same
  requests the NDJSON reports.
- The run is not a relabelled synthetic trace: the kernel version, cycle rate, trace date
  and per-pid events come from the target.
- The user-space timing is consistent with the kernel timeline.

**Does not prove**

- Hardware timing. This is QEMU/TCG; see `docs/LIMITATIONS.md`.
- A causal scheduler analysis. The trace shows recorded states, not a proof of why a job
  was late.
- That user trace events are captured. The engine emits `TraceEvent(_NTO_TRACE_INSERTSUSEREVENT, …)`
  per phase, but the stock `tracelogger` configuration used here did not surface the USER
  class, so the correlation uses THREAD/COMM only. The calls are retained in
  `evidence/qnx/afterimage-run-qnx-trace-x86_64` and documented honestly.

## Reproduce

1. Build the trace-enabled engine (same sources plus `TraceEvent` calls):
   `qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include native/src/main.c native/src/config.c native/src/portable.c native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c -o afterimage-run-qnx-trace`
2. Build the QEMU image, add `afterimage-run-qnx-trace`, `tracelogger` and `traceprinter`
   (plus `libtraceparser.so.1`), and run the block above.
3. Copy the three text files and the NDJSON into `evidence/qnx/`.
4. `npx tsx tools/kernel-trace.ts` regenerates `kernel-events.ndjson`,
   `kernel-summary.json` and `web/src/data/kernel-evidence.json`.

## Studio

The Studio imports `web/src/data/kernel-evidence.json`. When the loaded sync trace's SHA-256
matches the captured run (`kernelEvidence.syncSha256`), the inspector adds **Kernel IPC**,
**Kernel states** and **Kernel residual** rows for the selected job, and the comparison card
reports the captured kernel counts and median residual. Any other QNX trace — including an
imported QNX pair — does not inherit these rows. Synthetic traces keep the "no verified kernel
state" wording.
