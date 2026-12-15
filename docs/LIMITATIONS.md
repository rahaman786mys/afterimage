# LIMITATIONS

## Environment

- **No QNX hardware target is present on this machine.** The native path was cross-compiled with QNX SDP 8.0.6 and executed under QNX 8.0 QEMU; the raw `QNX_QEMU` traces are in `evidence/qnx/`. QEMU/TCG timing is virtualized, and no hardware performance number is claimed.
- The runnable demo uses the portable deterministic simulator and is labelled `SYNTHETIC`.

## Model boundaries

- The portable simulator is not the QNX kernel. It models synchronous IPC, blocking, service delay, a bounded queue and drops; it does not model interrupts, cache, SMP migration, priority inheritance, or kernel scheduling states.
- The native engine is one process with threads; it is not a resource manager or a multi-process isolation experiment.
- The service is single-threaded. Burst/overload behavior beyond the configured scenario is not explored.

## Experiment boundaries

- One workload shape (400 jobs, 10 ms period, 8 ms deadline), one service stall (80 ms); the main QNX pair uses queue capacity 4 and the pressure QNX workload uses capacity 2.
- The queued architecture protects the worker deadline in this workload. That is not a universal result. A different deadline, capacity or drop policy can change it.
- Deadline misses are counted against the job's relative deadline. The experiment does not model end-to-end chains beyond worker → preview.
- Skipped releases are an explicit overrun policy, not a kernel guarantee.
- QNX per-job `queue_depth` is sampled immediately before enqueue; the portable model records occupancy after enqueue. Summary max depth is cross-checked, so per-job depths can differ by one between the two backends.
- The captured QNX workload did not exercise `MsgSend` timeout. QNX timeout/drop/preview accounting and timed-out request evidence remain unverified; the timeout fixture demonstrates the portable model only.

## Analysis boundaries

- Metrics are only computed from recorded fields. Missing fields become unknown; they are not imputed.
- Percentiles are nearest-rank on the observed sample, not a distributional estimate.
- The deterministic explanation engine describes observed/calculated evidence and a possible interpretation. It does not prove kernel causation.
- No formal schedulability proof, model checking, or deterministic OS replay is claimed.

## Product boundaries

- The website/Studio are a static app; they do not run QNX experiments from the browser.
- "Run on QNX" generates commands and documentation; it does not execute a local target.
- Imported traces are validated structurally but cannot be authenticated. A declared `QNX_HARDWARE` source is provenance, not cryptographic proof.
- PDF export uses the browser print dialog; a PDF is not generated server-side.

## Deliberate non-goals

- Replacing QNX System Profiler / tracelogger.
- Cloud storage, accounts, or remote telemetry.
- AI-generated measurements or autonomous changes to a live system.
- A universal "decoupling is better" recommendation.
