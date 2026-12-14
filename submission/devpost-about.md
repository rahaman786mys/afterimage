## Inspiration

A periodic worker calls an optional preview service. Normally it replies in 1 ms. Then it stalls for 80 ms. The worker is blocked in `MsgSend`; its next absolute releases arrive while it cannot run. The log shows a late job. The timeline shows a long bar. Neither shows the *shape* of the failure: one missed deadline, eight skipped releases, then recovery.

AFTERIMAGE makes that shape visible. It is a host-based developer tool for QNX 8.0: it runs a controlled paired experiment, captures the raw NDJSON, and turns every missed deadline into an inspectable gap instead of a generic red dashboard tile.

## What it does

AFTERIMAGE runs the same workload, deadline, stall trigger and seed through two architectures:

- **A — Synchronous dependency:** the worker calls the preview service and blocks until reply or timeout.
- **B — Bounded decoupling:** the worker performs a bounded handoff to a fixed-capacity queue; a sender thread performs the IPC.

The Studio shows a paired stroke where every segment is a scheduled job. A missed deadline removes a segment and leaves a coral marker. A skipped release gets a separate amber dash. Clicking any gap selects the same job in both runs and opens the timing, IPC window, queue outcome and raw record.

The Evidence view keeps method, provenance, independent checks and limitations together. It can export JSON, CSV, Markdown and print/PDF. The Experiment Lab generates the exact native command or imports a captured pair. The Interactive Failure Lab runs the same deterministic model in the browser, and the Policy Builder evaluates a trace against explicit timing thresholds using the same evaluator as the CLI.

## How I built it

- **Native QNX engine — C11.** `native/qnx/qnx_engine.c` implements a service thread (`ChannelCreate`, `MsgReceive`, `MsgReply`), a periodic worker, and a sender thread in queued mode. It uses absolute releases, an explicit skip-on-overrun policy, `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &timeout, NULL)` immediately before `MsgSend`, and `SchedGet` for the observed policy/priority.
- **Kernel trace - C11 target side, TypeScript host side.** `tracelogger -s 10 -F2 -F3 -F7` captures THREAD and COMM events for the engine pid; `traceprinter` decodes the event file; `tools/kernel-trace.ts` converts cycle counts to nanoseconds, pairs the ordered SND/REC/REPLY triples with the ordered completed jobs, fits one clock offset and reports the residuals. 392/392 requests paired, median 0 ns, p95 21 us.
- **Bounded handoff - C11.** `native/src/spsc.c` is a fixed-capacity single-producer/single-consumer ring with acquire/release indices. The queued worker never waits for the preview reply.
- **Portable backend — C11.** A deterministic discrete-event simulator with the same CLI and NDJSON contract, used for the labelled synthetic host demo.
- **Studio — React 19 + TypeScript strict + Vite.** Custom SVG stroke and timeline; no chart or UI framework dependency. 25 analysis/policy/simulation/incident/QNX-evidence tests, 6 native C tests, 15 browser/accessibility tests.
- **Trace contract.** Versioned NDJSON (`afterimage.trace/v1`), JSON Schema, strict import validation, SHA-256 of imported files, CSV formula protection, and explicit backend/target provenance.

The native path was cross-compiled with **QNX SDP 8.0.6** (`qcc` 12.2.0, target `gcc_ntox86_64`) and executed on **QNX 8.0 x86_64 under QEMU 11.1.0**. The raw `QNX_QEMU` sync/queued traces, QNX ELF header, build log and serial capture are in `evidence/qnx/`. The QNX run produced 1 late / 8 skipped in synchronous mode and 0 late / 4 preview drops in queued mode; all seven independent checks pass, including kernel provenance.

That run was also captured with the QNX kernel tracer. The trace holds 5,322 THREAD and 1,518 COMM events for the engine's pid; the Studio shows the recorded `THRECEIVE`, `THREPLY` and `SND`/`REC`/`REPLY` ordering for each completed request, and the fitted residual against the user-space clock has a median of 0 ns. See `docs/KERNEL_TRACE.md`.

The project, repository and codelab were created during the QNX Global Hackathon submission period.

## Challenges

- Making the experiment **fair**: both runs share workload, deadline, stall trigger and seed; only the transport changes.
- Representing a **skipped release** without confusing it with a late job or missing telemetry.
- Making queue drops and preview age first-class outcomes instead of hiding them behind “the worker met its deadline.”
- Keeping the measured path free of console output, JSON serialization and disk writes.
- Designing a visual language that is precise at 400 segments and still readable on a 320 px screen.
- Making the browser honest: synthetic traces are visibly synthetic, and the QNX QEMU evidence is a separate, labelled category.

## Accomplishments

- A complete host product: paired experiment, stroke, timeline, inspector, comparison, import, evidence report, interactive lab, policy builder and guided tour.
- A native QNX source path with documented timeout semantics for both `SEND` and `REPLY`.
- A real QNX 8.0 QEMU execution with raw `QNX_QEMU` traces, build evidence and hashes.
- A captured QNX kernel trace of the same run: 392/392 requests paired with kernel SND/REC/REPLY events, median residual 0 ns, thread states visible per job.
- A deterministic demo that runs from `npm install` and does not require QNX.
- Explicit provenance on every screen; synthetic data can never silently become QNX evidence.
- Large traces: 200,000-job import and analysis verified, with bounded rendering and a 500-row event table.

## What I learned

The interesting real-time bug is usually not in the work; it is in the relationship between a worker and an optional dependency. The right question is not “which architecture wins?” but “which requirement am I willing to move?” A queue can protect a deadline while making preview data older or dropping it. That trade-off must be part of the design, not an afterthought.

## What's next

- Run the native engine on QNX 8.0 physical hardware and attach hardware scheduling/timing.
- Import native QNX kernel traces and show verified thread states.
- Add multi-pair baseline diffing and a repeatable benchmark suite.
- Extend the independent checks with workload-specific schedulability assumptions once hardware evidence exists.
