# DECISIONS

## D1 — One process, threads, explicitly stated

The QNX engine uses a worker thread, a sender thread and a service thread in one process. It does not claim process isolation. This keeps the comparison fair: both modes share the same service and timing infrastructure.

## D2 — Portable simulator, not fake QNX

No QNX SDP was available when this decision was made. The runnable backend is a deterministic C11 simulator that emits the same NDJSON contract and is labelled `SYNTHETIC`. The real QNX engine remains in `native/qnx/`. **Superseded for verification:** QNX SDP 8.0.6 now cross-compiles the native engine, and QNX 8.0 x86_64 QEMU evidence is in `evidence/qnx/`.

## D3 — Absolute releases, skip overruns

Periodic releases are absolute. A release that arrives while the worker is still blocked or running is recorded as `skipped`. No catch-up burst is generated; catch-up would distort the deadline evidence.

## D4 — Kernel timeout covers both blocking states

`TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &timeout, NULL)` is used immediately before `MsgSend`. The QNX 8.0 C Library Reference explicitly documents this combination for `STATE_SEND` and `STATE_REPLY`. `ChannelCreate(0)` avoids `_NTO_CHF_UNBLOCK`, which would let the server own unblocking.

## D5 — Bounded SPSC queue

The decoupled handoff is a fixed-capacity single-producer/single-consumer ring with acquire/release indices. No unbounded allocation and no mutex on the measured path. Capacity and drops are recorded.

## D6 — No console/JSON/disk in the measured path

Worker and service threads write into preallocated arrays. Serialization happens after join. This avoids measuring the serializer.

## D7 — Analysis in TypeScript, reused by the CLI

The web analysis module is the canonical implementation for response/slack/percentiles. The Node CLI runs the same TypeScript via `tsx`. The native summary is a cross-check, not a second product definition.

## D8 — Original SVG stroke, not a chart library

The signature is a single continuous path sampled at equal arc length into 400 segments. Rendering each segment individually is what makes a missed job a real gap rather than a decorative overlay. Custom SVG avoids a chart dependency and keeps accessibility control.

## D9 — Static site with local data

Vite builds a static app; fixtures are fetched from `public/fixtures`. No backend, login, database or cloud. Works offline after load and from `file://`-style static hosting.

## D10 — Provenance is a first-class field

`SYNTHETIC` is shown in the header, hero, evidence and reports. Imported files keep their declared source. A synthetic trace can never be relabelled as QNX by the UI.
