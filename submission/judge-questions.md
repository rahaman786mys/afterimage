# Judge questions — honest answers

### Does this genuinely use QNX?

The native engine uses documented QNX 8.0 interfaces: `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgReply`, `MsgSend`, `TimerTimeout`, `SchedGet`. It was cross-compiled with **QNX SDP 8.0.6** (`qcc` 12.2.0, x86_64) and executed on **QNX 8.0 x86_64 under QEMU 11.1.0**. The raw `QNX_QEMU` sync/queued traces, QNX ELF header, build log and serial capture are in `evidence/qnx/`. The default bundled demo is still labelled `SYNTHETIC`; the QNX pair is selectable as `qnxqemu01`. QNX hardware is not claimed.

### Is the experiment technically fair?

Both runs use the same workload, period, deadline, service-work time, stall trigger, stall duration, IPC timeout and seed. The only intended difference is the transport: direct blocking `MsgSend` versus a bounded queue plus sender thread. The queue capacity and drop policy are reported because they are part of the architecture, not hidden.

### Can the results be reproduced?

Yes for the synthetic fixture: `./afterimage-run` with the documented parameters, or `npm run dev` and the bundled pair. The NDJSON files are checked in. For QNX, the same CLI and schema were used; the native run and raw traces are in `evidence/qnx/`.

### Are the timing calculations correct?

Response = finish − planned release. Slack = planned release + relative deadline − finish. Missed means slack < 0; equality is on time. Executed lateness = late / executed jobs; skipped and unknown are excluded. Scheduled affected = (late + skipped) / scheduled releases. Preview drop rate uses preview requests as its denominator. Percentiles are nearest rank `ceil(p × n)`. The tests include hand-calculated values. The Studio recomputes metrics from the job records rather than trusting the summary.

### Why is a skipped release separate from a late job?

A late job ran and finished after its deadline. A skipped release never started because the worker was still blocked/running at that absolute release. Treating them as the same hides the overrun policy and inflates the response-time distribution. AFTERIMAGE records `status: "skipped"` and `measured: false`.

### What existing product already solves this?

QNX System Profiler/tracelogger is excellent at kernel trace capture and visualization. Perfetto/Trace Compass are strong general trace UIs. MAST/Cheddar do design-time schedulability. AFTERIMAGE is not claiming those are absent. Its contribution is the integrated **paired architecture experiment + clickable visual evidence + trade-off report** for this decision, with provenance. It does not replace the System Profiler.

### Is this a complete product or a demo?

It is a complete host product for the demo path: workable import, analysis, paired visualization, inspector, comparison, evidence export, experiment lab, docs. The remaining unverified path is QNX hardware/BSP timing; QNX 8.0 QEMU is verified and not a mocked feature.

### Does every important button work?

The Studio export downloads Markdown; Evidence exports JSON/CSV/Markdown and opens print/PDF; import reads both files and switches to the explorer; replay/pause/reset and speed work; the lab copies real commands and loads presets; docs links resolve. The two intentionally non-actions are external links (GitHub/Devpost) that require the repository/video to exist.

### Is the queued architecture better?

No universal claim. In the bundled workload it protects the worker deadline and drops four previews. A different queue capacity, deadline or drop policy can change the result. The product’s point is to make the trade-off inspectable.

### What would you do with more time?

Run the native engine on QNX 8.0 hardware and attach hardware scheduling/timing; add multi-pair benchmark repetition with order alternation; add workload-specific schedulability assumptions. The QNX QEMU trace and kernel correlation are already shipped.
