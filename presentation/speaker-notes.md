# Speaker notes

## Slide 1 — The hook

- Open with the gap, not the architecture.
- “This is a real product screenshot. The gap is job 160. The tool knows its response, slack, IPC window and queue outcome.”
- Say “synthetic fixture” before a judge asks. It buys credibility.
- The tagline is literal: the drawing is a scheduled-job timeline sampled along an arc.

## Slide 2 — The problem

- The engineer’s question is “why did my worker miss?” not “show me every kernel event.”
- A skipped release is not a slow job. This distinction is the spine of the product.
- Emphasize that decoupling changes the failure mode; it does not delete it.

## Slide 3 — The experiment

- Same workload, deadline, stall trigger and seed. The only intended variable is the transport.
- Synchronous: worker is blocked in `SEND`/`REPLY`.
- Queued: worker never blocks; a sender does. Queue capacity 4, drops measured.
- Do not say “queued is better.” Say “queued moved the cost.”

## Slide 4 — The investigation

- Walk the click path: gap → both experiments → timeline → inspector → raw record.
- Numbers: planned 1.600 s, deadline 1.608 s, response 83.02 ms, slack −75.02 ms, IPC window 81.02 ms.
- The service stall is 80 ms. The difference between 83.02 and 80 is work/transit/service; do not hand-wave.
- The synthetic trace has no verified QNX thread states. Say it.

## Slide 5 — The results

- Table is computed from the fixture, not typed by hand.
- Trade-off: 4 drops and max depth 4.
- Limitations: one workload; QNX QEMU verified, hardware pending; no universal claim.

## Slide 6 — The impact

- The product is for the decision, not for a single demo.
- Native path: documented QNX calls; cross-compiled and QEMU-executed.
- Codelab makes it teachable.
- Close on “See the evidence, not a screenshot.”

## Likely questions

- **“Did it run on QNX?”** Yes: QNX 8.0 x86_64 under QEMU, with raw `QNX_QEMU` traces in `evidence/qnx/`. Hardware timing is still pending. The default demo remains labelled synthetic.
- **“Why not use System Profiler?”** It is the right raw capture tool. AFTERIMAGE is the paired experiment/investigation layer above a trace, not a replacement.
- **“Is the queued result fair?”** Same workload and stall; queue capacity and drops are part of the queued architecture and are reported.
- **“What is novel?”** The integrated evidence workflow: paired experiment, deadline-gap visualization, click-to-source, trade-off report. Individual techniques have prior art.
- **“What would you do next?”** Run on QNX hardware, attach hardware traces, repeat benchmarks with order alternation.
