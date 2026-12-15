# PROJECT_SPEC — AFTERIMAGE

## One sentence

AFTERIMAGE is a QNX 8.0 engineering observatory that runs a controlled paired experiment between a synchronous preview dependency and a bounded decoupled handoff, then turns the measured timing into an explorable drawing where every missed deadline is a visible gap.

## Tagline

**See the deadline you missed.**

## Secondary positioning

Make invisible real-time failures visible.

## Problem

A periodic worker often calls an optional preview or enrichment service and waits for the reply. When that service stalls, the worker's next releases are delayed or skipped. Logs and ordinary timelines hide the relationship between the wait and the missed deadline, especially for engineers new to real-time systems.

## Experiment

Both architectures run the same periodic workload, deadline, service delay and seed.

- **A — Synchronous dependency:** the worker calls the preview service and blocks in `MsgSend` until reply or timeout.
- **B — Decoupled dependency:** the worker makes a bounded nonblocking handoff to a queue; a separate sender thread performs the IPC.

The experiment deliberately makes the trade-off visible. B may protect worker deadlines but can drop previews, increase preview age, or build queue depth. AFTERIMAGE must show those costs, not declare a universal winner.

## Signature experience

A continuous original drawing is divided into 400 segments, one per scheduled job. Two synchronized copies are rendered from the two traces. On-time jobs draw normally. Late jobs leave a coral gap with a deadline marker. Skipped jobs use a separate amber pattern. Missing telemetry uses a neutral pattern. Clicking any gap synchronizes both experiments, the timeline, the inspector and the raw record.

## Required surfaces

1. Website with a real paired hero visualization.
2. Studio: Overview, Experiment, Trace Explorer, Comparison, Evidence, Documentation.
3. Portable host demo with synthetic fixtures (clearly labelled).
4. Native QNX engine (cross-compiled; QNX 8.0 QEMU verified; hardware unverified).
5. Experiment Lab generating exact native commands and loading presets.
6. Evidence reports: JSON, CSV, print/PDF, screenshots.
7. Codelab: Move a Blocking Preview Off a QNX Periodic Worker.
8. Presentation and submission kit.

## Data provenance categories

- `SYNTHETIC` — portable simulator, never presented as QNX.
- `PORTABLE_HOST` — a real host measurement, if used.
- `QNX_QEMU` — QNX in QEMU, when captured.
- `QNX_HARDWARE` — QNX on hardware, when captured.
- `QNX_UNKNOWN` — QNX with an undeclared target; never promoted.

Every screen and report must show the provenance.

## Success criteria

- `npm run build` and `npm test` pass.
- Native portable build and C tests pass.
- Two paired fixtures, analysis, paired stroke, inspector, report export, import and comparison work end to end.
- Responsive layouts verified at 1920, 1440, 1366, 1024, 768, 390 and 320 widths.
- No dead primary controls.
- Claims match evidence; QNX 8.0 QEMU execution is claimed and evidenced; hardware execution is not claimed.

## Non-goals

- Universal schedulability proof.
- Deterministic replay of the QNX kernel.
- Replacing the QNX System Profiler / tracelogger.
- A cloud backend, login system, or AI dependency.
- Fabricated QNX screenshots or measurements.
