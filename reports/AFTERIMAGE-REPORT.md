# AFTERIMAGE — engineering report

**Date:** 2026-12-13  
**Status:** **HOST DEMO ONLY — QNX TARGET VERIFICATION PENDING**  
**Category:** Developer Tooling & Host Tools  
**License:** Apache-2.0

## Executive summary

AFTERIMAGE is an interactive real-time observatory for QNX 8.0. It runs a controlled paired experiment between a synchronous optional dependency and a bounded decoupled handoff, then renders missed deadlines as missing segments in a continuous drawing. Each visual gap links to the measured job, IPC window, queue outcome and raw record.

The host product is complete and tested. The QNX 8.0 native path is source-complete but has not been compiled or run on QNX because no SDP, target or QNX QEMU exists in this environment. No QNX measurement is claimed.

## Demo result

Bundled synthetic pair (`demo01`): 400 jobs, 10 ms period, 8 ms deadline, 80 ms service stall at job 160.

| Metric | Synchronous | Queued |
|---|---:|---:|
| Late jobs | 1 | 0 |
| Skipped releases | 8 | 0 |
| Failure rate | 0.26% | 0.00% |
| Median response | 3.02 ms | 2.00 ms |
| P95 response | 3.02 ms | 2.00 ms |
| Worst slack | −75.02 ms | 6.00 ms |
| Preview drops | 0 | 4 |
| Max queue depth | 0 | 4 |
| Worst preview age | 83.02 ms | 83.02 ms |

The queued architecture protects the worker deadline in this workload; it does not eliminate the cost. Four previews are dropped and queue capacity becomes part of the real-time design.

## Evidence

- **Native QNX path:** `native/qnx/qnx_engine.c` — `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgReply`, `MsgSend`, `TimerTimeout(_NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY)`, `SchedGet`.
- **Bounded handoff:** `native/src/spsc.c`.
- **Trace contract:** `schema/afterimage-trace.schema.json`, `afterimage.trace/v1`.
- **Analysis:** `web/src/analysis/metrics.ts`; CLI reuses the same module in `tools/analyze.ts`.
- **Signature:** `web/src/visualization/StrokePair.tsx`; 400 equal arc-length segments per run.
- **Docs:** `docs/QNX_INTEGRATION.md`, `docs/EVENT_SCHEMA.md`, `docs/METHOD.md`, `docs/CODELAB.md`, `docs/LIMITATIONS.md`.

## Verification

| Check | Result |
|---|---|
| Native portable build | Pass |
| C tests | 6 / 6 pass |
| TypeScript strict | Pass |
| Analysis tests | 8 / 8 pass |
| Production build | Pass |
| Browser + accessibility tests | 9 / 9 pass |
| No overflow 320–1920 | Pass |
| QNX compile/target | **Not run** |
| QNX performance | **Not claimed** |

## Artifacts

- Studio/website: `web/` (build in `web/dist`)
- Demo video: `afterimage-demo.mp4` (2:45, 1920×1080)
- Presentation: `presentation/afterimage-deck.pdf`
- Submission copy: `submission/devpost.md`
- Evidence map: `submission/evidence-map.md`
- Codelab: `docs/CODELAB.md`

## Limitations

- Synthetic data is not QNX evidence.
- The portable simulator is not the kernel.
- Results depend on workload, deadline, service delay, queue capacity and drop policy.
- No universal architecture recommendation.
- Native QNX runtime, timer resolution and scheduling have not been verified on a target.

## Next

Compile `native/qnx/qnx_engine.c` with `qcc`, run the paired commands on QNX 8.0 hardware or QEMU, attach `QNX_QEMU`/`QNX_HARDWARE` traces, and repeat benchmarks with order alternation. Do not publish a QNX claim until that evidence exists.
