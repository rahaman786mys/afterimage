# Demonstration video — 165 seconds

Maximum allowed: under 3 minutes. This cut is **2:45** (165 s).  
No third-party music. No QNX footage is fabricated. The demo is the host Studio; the native QNX source is shown and labelled target-unverified.

## Timed script

| Time | Picture | Narration |
|---|---|---|
| 0:00–0:12 | Title card: AFTERIMAGE symbol, “See the deadline you missed.” Paired stroke appears; coral gap at job 160. | “A QNX system can build cleanly and still miss a deadline. AFTERIMAGE makes the failure visible.” |
| 0:12–0:30 | Studio overview; metric row 400 / 1 / 8 / 0 / 4. | “A periodic worker calls an optional preview. The service stalls for eighty milliseconds. The worker is blocked, one deadline is missed, and eight scheduled releases disappear.” |
| 0:30–0:50 | Trace Explorer; click the coral gap; inspector shows job 160, 83.02 ms response, −75.02 ms slack. | “Click the gap. Both experiments select the same job. The inspector shows the planned release, the eighty-three millisecond response, and the seventy-five millisecond negative slack.” |
| 0:50–1:08 | Timeline; skipped amber blocks and queued drops; comparison table. | “The timeline separates one late job from eight skipped releases. The queued run keeps every deadline, but it drops four previews and reaches queue depth four. That is the trade-off.” |
| 1:08–1:28 | Experiment Lab; command text; terminal runs the portable engine; summary lines. | “One CLI, one schema, one seed. The portable simulator runs the same experiment on the host. The output is labelled synthetic because this machine has no QNX target.” |
| 1:28–1:48 | QNX source: `qnx_engine.c`; highlight `ChannelCreate`, `MsgReceive`, `MsgReply`, `TimerTimeout`, `MsgSend`; docs. | “The native path is real QNX code. A channel, synchronous receive and reply, and a timeout that covers both send and reply blocking states. The actual scheduling policy is read with SchedGet. It is source-complete, but target verification is still pending.” |
| 1:48–2:08 | Evidence report; export buttons; limitations section. | “The evidence report keeps the method, the measurements, the provenance and the limitations in one place. Synthetic data stays synthetic. No number is invented.” |
| 2:08–2:28 | Website hero; codelab title; docs QNX page. | “AFTERIMAGE is also a codelab: move a blocking preview off a periodic worker. Build the baseline, introduce the stall, measure it, then implement bounded decoupling and compare.” |
| 2:28–2:45 | Closing card: “See the evidence, not a screenshot.” Logo, repo, Apache-2.0. | “AFTERIMAGE does not ask engineers to trust a screenshot. It gives them the evidence to investigate it.” |

## Production notes

- Capture the Studio at 1440×900, browser zoom 100%.
- Use the bundled `demo01` fixture. Keep the `SYNTHETIC` provenance chip visible in every Studio shot.
- Do not show a fake QNX terminal. The native section shows repository source and docs; the terminal section runs the portable host engine and says so.
- Cursor: move slowly; pause 400–600 ms on the coral gap and the inspector values.
- Subtitles: burn-in or SRT; keep technical terms (MsgSend, SEND, REPLY, slack, NDJSON) readable.
- Title/closing cards use the AFTERIMAGE design system; no QNX logo.

## On-screen text

- “1 missed deadline”
- “8 skipped releases”
- “83.02 ms response · −75.02 ms slack”
- “0 late · 4 preview drops · queue depth 4”
- “SYNTHETIC — portable simulator, not QNX evidence”
- “Source-complete native QNX path · target verification pending”
- “See the evidence, not a screenshot.”
