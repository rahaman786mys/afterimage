# Devpost submission — AFTERIMAGE

## Name

AFTERIMAGE

## Tagline

See the deadline you missed.

## Elevator pitch

An interactive **host-based** QNX 8.0 developer tool that runs a controlled synchronous-vs-decoupled experiment and renders every missed deadline as a real gap in a drawing.

## Category

Developer Tooling & Host Tools

Created during the QNX Global Hackathon submission period (December 2026).

## Inspiration

A periodic worker calls an optional preview service. Normally it replies in 1 ms. Then it stalls for 80 ms. The worker is blocked in `MsgSend`; its next absolute releases arrive while it cannot run. The log shows a late job. The timeline shows a long bar. Neither shows the shape of the failure: one missed deadline, eight skipped releases, then recovery.

We wanted to make that shape visible without inventing data — and to show the cost of “just decouple it,” not hide it.

## What it does

AFTERIMAGE runs the same workload, deadline, stall trigger and seed through two architectures:

- **A — Synchronous dependency:** the worker calls the preview service and blocks until reply or timeout.
- **B — Bounded decoupling:** the worker performs a bounded handoff to a fixed-capacity queue; a sender thread performs the IPC.

It records per-job timing, IPC windows, queue status/depth and preview outcomes. The Studio then shows:

- a **paired stroke** where each of 400 segments is a scheduled job;
- a missing coral segment for a missed deadline, with a marker;
- a separate amber pattern for a skipped release;
- a neutral mark for missing/unknown telemetry;
- a synchronized timeline, inspector and raw NDJSON record when a gap is clicked;
- a comparison of response, slack, drops, queue depth and preview age;
- a print-ready evidence report with method, provenance and limitations;
- an **Interactive Failure Lab** that runs the same deterministic model in the browser with presets, export, and “open in Studio”;
- an Experiment Lab that generates the exact native command and imports captured pairs;
- a **timing-policy builder** that uses the same evaluator as the `verify:trace` CLI;
- an **incident evidence view** with observed/configured/inferred/unknown/recommended classes and copy/export;
- a **60-second guided tour** that drives the real Studio.

The bundled demo (`demo01`) produces **1 late job and 8 skipped releases** in synchronous mode, and **0 late jobs with 4 preview drops and queue depth 4** in queued mode. Those are synthetic portable-simulator results. The same paired workload was also cross-compiled and executed on QNX 8.0 x86_64 under QEMU; its raw traces are in `evidence/qnx/`.

The QNX run was also captured with the **QNX kernel tracer**. `tracelogger` recorded 5,322 THREAD and 1,518 COMM events for the engine's pid; `traceprinter` decoded them, and the Studio now shows **kernel-verified thread states and IPC ordering** for each completed request (`THRECEIVE`, `THREPLY`, `THRUNNING`, `SND`/`REC`/`REPLY`), aligned to the user-space records with a median residual of 0 ns and a p95 of 21 us. Method and limits: `docs/KERNEL_TRACE.md`.

## The signature experience

One original continuous stroke is sampled into 400 equal arc-length segments. Each segment maps to a scheduled job. A late job removes its segment and leaves a coral deadline marker; a skipped release gets a distinct dashed pattern; unknown telemetry is neutral.

Clicking a gap selects the same job in both experiments, seeks the timeline, and opens the paired evidence:

- planned release, actual start, finish, deadline;
- response time and timing slack;
- IPC start/return (sync) and preview outcome (queued);
- queue depth and drop status;
- the raw records.

This is the product’s memorable moment: an engineering failure becomes a visible, inspectable absence rather than a generic red dashboard tile.

## How we built it

- **Native engine:** C11. `native/qnx/qnx_engine.c` implements a service thread (`ChannelCreate(0)`, `MsgReceive`, `MsgReply`), a periodic worker, and — in queued mode — a sender thread. It uses absolute releases, an explicit skip-on-overrun policy, and `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &timeout, NULL)` immediately before `MsgSend`. Actual scheduling is read with `SchedGet`.
- **Kernel trace:** `tracelogger -s 10 -F2 -F3 -F7` on the QNX target, `traceprinter` to text, then `tools/kernel-trace.ts` converts cycle counts to nanoseconds, pairs the ordered SND/REC/REPLY triples with the ordered completed jobs, fits one clock offset and reports the residuals (392/392 paired; median 0 ns, p95 21 us).
- **Bounded handoff:** `native/src/spsc.c` is a fixed-capacity single-producer/single-consumer ring with acquire/release indices. No unbounded allocation on the measured path.
- **Portable backend:** a deterministic C11 discrete-event simulator with the same CLI and NDJSON contract. This is what runs in the demo on a host without a QNX SDP; every record is labelled `SYNTHETIC`.
- **Studio:** React 19 + TypeScript strict + Vite. Custom SVG stroke/timeline; no chart or UI framework dependency. 29 analysis/policy/simulation/incident/kernel-evidence tests, 6 native C tests, 15 browser/accessibility tests, viewport checks 320–1920. Large traces are verified to 200,000 jobs; above 1,200 segments the stroke aggregates ranges instead of dropping failures.
- **Data:** versioned NDJSON (`afterimage.trace/v1`), JSON Schema, strict import validation, SHA-256 of imported files, CSV formula protection, explicit backend/target provenance.
- **Docs:** architecture, QNX integration, schema, method, benchmarks, limitations, and a standalone codelab.

## Why QNX

The experiment is about synchronous IPC and the shape of a periodic worker. That is native QNX territory: `MsgSend`/`MsgReceive`/`MsgReply`, blocking states, kernel timeouts, and the decision to insert a bounded handoff. The product is designed to consume QNX captures and keep the QNX provenance visible.

The native engine is in `native/qnx/`. It records the actual scheduling policy/priority and uses documented QNX APIs. Backend selection is explicit: `auto` chooses native only in a QNX build, `portable` is always synthetic, and explicit QNX never silently falls back. `--target qemu|hardware|unknown` prevents a native run from being mislabelled QEMU.

It was cross-compiled with **QNX SDP 8.0.6** (`qcc` 12.2.0, x86_64) and executed on **QNX 8.0 x86_64 under QEMU 11.1.0**. The raw `QNX_QEMU` traces, QNX ELF header, build log and QEMU serial capture are in `evidence/qnx/`. QNX hardware and hardware timing are not claimed.

## QNX evidence map

- `native/qnx/qnx_engine.c` — `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgReply`, `MsgSend`, `TimerTimeout`, `SchedGet`.
- `native/src/spsc.c` — bounded SPSC queue with acquire/release ordering.
- `native/src/telemetry.c` — QNX/portable source categories in the run header.
- `schema/afterimage-trace.schema.json` — versioned trace contract.
- `evidence/qnx/` - `QNX_QEMU` sync/queued traces, QNX ELF header, `qcc` build log, QEMU serial log and SHA-256 hashes.
- `evidence/qnx/kernel-*.txt` - traceprinter header, 5,322 THREAD and 1,518 COMM events for the engine pid.
- `evidence/qnx/kernel-events.ndjson` - decoded kernel events with nanosecond timestamps.
- `evidence/qnx/kernel-summary.json` - counts, provenance, input hashes and correlation residuals.
- `tools/kernel-trace.ts` - parser and correlation; `docs/KERNEL_TRACE.md` - method and limits.
- `docs/QNX_INTEGRATION.md` — timeout semantics and evidence map.
- `docs/CODELAB.md` — build/run/import codelab.
- `docs/LIMITATIONS.md` — explicit hardware status.

## Challenges

- Making the experiment **fair**: same workload, deadline, stall trigger and seed; only the architecture changes.
- Representing a **skipped release** without confusing it with a late job or missing telemetry.
- Making queue drops and preview age first-class outcomes instead of hiding them behind “worker met its deadline”.
- Keeping the measured path free of console output, JSON serialization and disk writes.
- Designing a visual language that is precise at 400 segments and still readable on a 320 px screen.
- Resisting the temptation to claim QNX execution when the environment could not provide it.

## Accomplishments

- A complete, working host product: paired experiment, stroke, timeline, inspector, comparison, import, evidence report, interactive failure lab, experiment command generator.
- A native QNX source path with documented timeout semantics covering both `SEND` and `REPLY`.
- A QNX 8.0.6 cross-compile and QNX 8.0 x86_64 QEMU execution with raw `QNX_QEMU` evidence.
- A captured QNX kernel trace of the same workload: 392/392 requests paired with kernel SND/REC/REPLY events, median residual 0 ns, p95 21 us, with the Studio showing the recorded thread states.
- A deterministic demo that runs from `npm install` and does not require QNX.
- Explicit provenance on every screen; synthetic data can never silently become QNX evidence.
- 29 analysis/policy/simulation/incident/kernel-evidence tests, 6 C tests, 15 Playwright tests, production build, 200,000-job traces, viewport checks 320/390/768/1024/1366/1920.

## What we learned

The interesting real-time bug is usually not in the work; it is in the relationship between a worker and an optional dependency. The right question is not “which architecture wins?” but “which requirement am I willing to move?” A queue can protect a deadline while making preview data older or dropping it. That trade-off must be part of the design, not an afterthought.

## What is next

- Run the native engine on QNX 8.0 physical hardware and attach hardware scheduling/timing.
- Attach hardware scheduling and timer-resolution data on a physical QNX target.
- Add multi-pair baseline diffing and a repeatable benchmark suite.
- Extend the independent checks with workload-specific schedulability assumptions once hardware evidence exists.

## Built with

C11, QNX 8.0 APIs, CMake, React 19, TypeScript, Vite, SVG, Node.js, Vitest, Playwright, Apache-2.0.

## Build and run

- **QNX version:** QNX SDP 8.0.6 (GA8.0.6)
- **Target:** QEMU x86_64 (`--target qemu`); QNX hardware not tested
- **Toolchain:** `qcc` 12.2.0, target `gcc_ntox86_64`
- **Host:** Windows 11 x86_64
- **Build:** `native\build-qnx-windows.cmd` (Windows) or `sh native/build-qnx.sh x86_64` (QNX/Linux)
- **Run/import:** [`docs/QNX-SETUP-REQUIRED.md`](https://github.com/rahaman786mys/afterimage/blob/main/docs/QNX-SETUP-REQUIRED.md)
- **Evidence:** [`evidence/qnx/`](https://github.com/rahaman786mys/afterimage/tree/main/evidence/qnx)

The build requires `-D_QNX_SOURCE` for `CLOCK_MONOTONIC` in QNX libc. The raw `QNX_QEMU` sync/queued traces and the QNX ELF header are in the repository.

## Links

- Repository: https://github.com/rahaman786mys/afterimage
- Live site: https://rahaman786mys.github.io/afterimage/
- Studio: https://rahaman786mys.github.io/afterimage/#/studio
- Demo video: `afterimage-demo.mp4` — 2:45, 1920×1080, screen-recorded in the Studio. No third-party music; narration only.
- YouTube: https://youtu.be/xiMubXj2ttg
- Build/run instructions: https://github.com/rahaman786mys/afterimage/blob/main/docs/QNX-SETUP-REQUIRED.md
- QNX evidence: https://github.com/rahaman786mys/afterimage/tree/main/evidence/qnx
- Slide deck: https://github.com/rahaman786mys/afterimage/blob/main/presentation/afterimage-deck.pdf
- Codelab: https://github.com/rahaman786mys/afterimage/blob/main/docs/CODELAB.md

## Honesty

The bundled default fixtures are synthetic. The separate QNX QEMU traces were produced by the native engine under QEMU and pass every independent check. QNX hardware and hardware timing are not claimed. QNX is a trademark of BlackBerry Limited; this project is not affiliated with or endorsed by BlackBerry.
