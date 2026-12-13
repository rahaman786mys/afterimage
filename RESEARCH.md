# RESEARCH

Research date: 2026-12-13. Sources were read from the live web; URLs and conclusions are recorded below.

## Competition constraints

Official rules: https://qnx.devpost.com/rules (read 2026-12-13).

- Submission period ends **December 15, 2026, 2:00 pm Eastern Time**.
- Project must run on/target QNX 8.0, **or** be a host-based tool that builds, tests, analyzes or otherwise supports QNX 8.0 software.
- Category **Developer Tooling & Host Tools** is explicitly available.
- Public open-source repository with a detectable license; complete source, assets and instructions.
- Video < 3 minutes, public YouTube, must show the project functioning on its intended platform.
- Evidence of QNX use must be identifiable: QNX APIs, headers, build files, output, or functionality aimed at QNX.
- Four equally weighted criteria: Technological Implementation, Design, Potential Impact, Innovation & AI Creativity (25% each).
- New projects must be created during the submission period.

Other official pages: https://qnx.devpost.com/details/dates, https://qnx.software/en/developers/get-started/qnx-everywhere, https://www.qnx.com/developers/docs/8.0/.

## QNX semantics used

- `MsgSend` blocks in `STATE_SEND` until received, then `STATE_REPLY` until reply. `ETIMEDOUT` is returned when a kernel timeout unblocks the call. Source: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html
- `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &timeout, NULL)` times out both blocking states. `NULL` notify implies `SIGEV_UNBLOCK`. Source: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/t/timertimeout.html
- `_NTO_CHF_UNBLOCK` on the channel changes unblocking semantics; the native engine uses `ChannelCreate(0)` to keep the client-side timeout authoritative.
- QNX priority inheritance is message-driven. Source: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.sys_arch/topic/ipc_Priority_inheritance_messages.html
- Kernel tracing uses `TraceEvent`/`tracelogger`/`traceprinter` and the System Profiler. Sources: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/t/traceevent.html, https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.utilities/topic/t/tracelogger.html, https://www.qnx.com/developers/docs/qnxtoolkit/com.qnx.doc.qnxtoolkit.user_guide/topic/using_the_system_profiler.html
- QNX `/proc` is a debugging interface and its documentation warns it can perturb the observed process; AFTERIMAGE does not rely on it for production measurement.

## Existing products

| Product | Strength | Gap AFTERIMAGE targets |
|---|---|---|
| QNX System Profiler | Kernel trace views, CPU, message events, timeline | Raw observation, not a paired architecture experiment or a guided deadline autopsy. |
| Perfetto | Excellent system tracing/UI, SQL analysis | Not QNX; no paired sync/queued experiment or QNX IPC semantics. |
| Eclipse Trace Compass | CTF/LTTng analysis, state systems | Linux-centric; no QNX experiment runner. |
| tracelogger/traceprinter | Native QNX capture and text dump | No product-level comparison, evidence report or educational visualization. |
| MAST/Cheddar | Model-based schedulability analysis | Design-time worst case, not measured incident evidence. |
| Runtime verification tools | Trace property verdicts | Not an interactive QNX architecture observatory. |

Sources: https://perfetto.dev/, https://eclipse.dev/tracecompass/, https://mast.unican.es/, http://beru.univ-brest.fr/cheddar.

## Differentiation

The defensible combination is:

1. A **controlled paired experiment** on QNX with the same workload and service delay.
2. **Visual deadline evidence**: an original continuous drawing whose gaps are data, not decoration.
3. **Clickable failure-to-source**: every gap maps to job, IPC, queue and raw records.
4. **Reproducibility**: one command, one seed, one schema.
5. **Trade-off accounting**: queue drops and preview age are first-class results, not hidden.
6. **Education**: the codelab teaches the engineering decision, not just the tool.

No claim is made that any single technique is unprecedented. The contribution is the integrated, evidence-first product experience.

## Unverified assumptions

- The QNX 8.0 engine was cross-compiled with QNX SDP 8.0.6 and executed on QNX 8.0 x86_64 under QEMU. QEMU/TCG timing and hardware-specific scheduling remain unverified; see `evidence/qnx/`.
- The portable simulator is a model, not a kernel. Its numbers are synthetic and labelled as such.
- No claim that queued mode is universally better. Results depend on workload, deadline, service delay, queue capacity and drop policy.

## Design references

- QNX brand/typography not copied; AFTERIMAGE uses an original identity.
- Fonts: locally bundled open-source (OFL) fonts only.
- No third-party trademarks in the product or video beyond nominative references required to describe QNX compatibility.
