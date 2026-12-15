# AFTERIMAGE — engineering report

**Date:** 2026-12-14  
**Status:** **QNX 8.0 QEMU VERIFIED — HARDWARE PENDING**  
**Category:** Developer Tooling & Host Tools  
**License:** Apache-2.0

## Executive summary

AFTERIMAGE is an interactive real-time observatory for QNX 8.0. It runs a controlled paired experiment between a synchronous optional dependency and a bounded decoupled handoff, then renders missed deadlines as missing segments in a continuous drawing. Each visual gap links to the measured job, IPC window, queue outcome and raw record.

The host product is complete and tested. The QNX 8.0 native path was cross-compiled with QNX SDP 8.0.6 (`qcc` 12.2.0, x86_64) and executed on QNX 8.0 under QEMU 11.1.0. The raw `QNX_QEMU` traces pass every independent check. No QNX hardware performance is claimed; QEMU/TCG timing is virtualized.

## Demo result

Bundled synthetic pair (`demo01`): 400 jobs, 10 ms period, 8 ms deadline, 80 ms service stall at job 160.

| Metric | Synchronous | Queued |
|---|---:|---:|
| Late jobs | 1 | 0 |
| Skipped releases | 8 | 0 |
| Executed lateness | 0.26% (1 / 392) | 0.00% (0 / 400) |
| Scheduled affected | 2.25% (9 / 400) | 0.00% (0 / 400) |
| Preview drop rate | — | 1.00% (4 / 400) |
| Median response | 3.02 ms | 2.05 ms |
| P95 response | 3.02 ms | 2.05 ms |
| Worst slack | −75.02 ms | 5.95 ms |
| Preview drops | 0 | 4 |
| Max queue depth | 0 | 4 |
| Worst preview age | 83.02 ms | 83.07 ms |

The queued architecture protects the worker deadline in this workload; it does not eliminate the cost. Four previews are dropped and queue capacity becomes part of the real-time design.

### QNX 8.0 QEMU result

| QNX_QEMU run | Synchronous | Queued |
|---|---:|---:|
| Late jobs | 1 | 0 |
| Skipped releases | 8 | 0 |
| Preview drops | 0 | 4 |
| Median response | 4.77 ms | 3.86 ms |
| P95 response | 5.59 ms | 4.69 ms |
| Worst slack | −77.89 ms | 2.49 ms |

These are native QNX execution records, not relabelled synthetic traces. The kernel-traced sync replication used by the Studio (`qemu-sync-trace.ndjson`) measured 4.45 ms median and −76.43 ms worst slack; the table above is the untraced same-boot control pair. A second QNX pressure workload (queue capacity 2, `qnx-pressure-*.ndjson`) measured 5.07 ms sync / 3.42 ms queued with 6 preview drops; it is NDJSON-only. See `evidence/qnx/`.

## Evidence

- **Native QNX path:** `native/qnx/qnx_engine.c` — `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgReply`, `MsgSend`, `TimerTimeout(_NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY)`, `SchedGet`.
- **Bounded handoff:** `native/src/spsc.c`.
- **Trace contract:** `schema/afterimage-trace.schema.json`, `afterimage.trace/v1`.
- **Analysis:** `web/src/analysis/metrics.ts`; CLI reuses the same module in `tools/analyze.ts`.
- **Signature:** `web/src/visualization/StrokePair.tsx`; 400 equal arc-length segments per bundled run; above 1,200 segments the browser aggregates ranges while preserving at least one failure per marked range.
- **Large traces:** 200,000 jobs verified end-to-end; 1,000,000-line parser cap; 128 MB per-file browser cap; 500-row event-table window.
- **QNX QEMU evidence:** `evidence/qnx/` — raw `QNX_QEMU` traces, QNX ELF header, `qcc` build log, QEMU serial log and hashes.
- **Docs:** `docs/QNX_INTEGRATION.md`, `docs/EVENT_SCHEMA.md`, `docs/METHOD.md`, `docs/CODELAB.md`, `docs/REGRESSION.md`, `docs/QNX-SETUP-REQUIRED.md`, `docs/TROUBLESHOOTING.md`, `docs/LIMITATIONS.md`.

## Verification

| Check | Result |
|---|---|
| Native portable build | Pass |
| C tests | 6 / 6 pass |
| TypeScript strict | Pass |
| Unit tests (Vitest) | 29 / 29 pass |
| Production build | Pass |
| Browser + accessibility tests | 15 / 15 pass |
| No overflow 320–1920 | Pass |
| 200,000-job import | Pass |
| QNX 8.0 cross-compile | Pass (`qcc` 12.2.0, x86_64) |
| QNX 8.0 QEMU execution | Pass (`QNX_QEMU`) |
| QNX hardware | **Not run** |

## Artifacts

- Studio/website: `web/` (build in `web/dist`)
- Demo video: `afterimage-demo.mp4` (2:45, 1920×1080)
- Public YouTube: https://youtu.be/xiMubXj2ttg
- Presentation: `presentation/afterimage-deck.pdf`
- Submission copy: `submission/devpost.md`
- Evidence map: `submission/evidence-map.md`
- Codelab: `docs/CODELAB.md`

## Limitations

- Synthetic data is not QNX evidence.
- The portable simulator is not the kernel.
- Results depend on workload, deadline, service delay, queue capacity and drop policy.
- No universal architecture recommendation.
- QNX 8.0 QEMU runtime and recorded SCHED_RR scheduling are verified; hardware runtime, hardware timer resolution and BSP-specific scheduling remain unverified.

## Next

Compile `native/qnx/qnx_engine.c` with `qcc` and run the paired commands on QNX 8.0 hardware; attach `QNX_HARDWARE` traces and repeat benchmarks with order alternation. The QNX QEMU claim is already supported by `evidence/qnx/`; hardware claims remain pending.

