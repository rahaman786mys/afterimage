# Demonstration video — 164.7 seconds

Final cut: **`afterimage-demo.mp4`**, 164.7 s, 1920×1080, 25 fps, H.264/AAC.  
Public: https://youtu.be/-ayKklpNadE

No third-party music. No QNX hardware footage is fabricated. The demo shows the host Studio and a separately captured QNX 8.0 QEMU execution.

## Narration and picture

| Time | Picture | Narration |
|---|---|---|
| 0:00–0:12 | Homepage hero and paired stroke | A QNX system can build cleanly and still miss a deadline. AFTERIMAGE makes the failure visible. |
| 0:12–0:30 | Problem section | A periodic worker calls an optional preview. The service stalls for eighty milliseconds. The worker blocks, one deadline is missed, and eight scheduled releases disappear. |
| 0:30–0:42 | Studio overview; metric row | The Studio shows one late job, eight skipped releases, and four dropped previews. The two strokes are the same drawing, sampled from two executions. |
| 0:42–1:00 | Trace Explorer; job 160 selected | Click the gap. Both experiments select job one sixty. The inspector shows an eighty-three millisecond response and a seventy-five millisecond negative slack. |
| 1:00–1:14 | Timeline | The timeline separates one late job from eight skipped releases. |
| 1:14–1:20 | Comparison | The queued run keeps every deadline, but drops four previews and reaches queue depth four. That is the trade-off. |
| 1:20–1:40 | Current Experiment view; generated command and lab | One command, one schema, one seed. The portable simulator runs the experiment on this host; the native engine runs the same experiment under QNX QEMU. Provenance stays explicit. |
| 1:40–2:00 | QNX QEMU evidence card (4.45 ms traced sync / 3.86 ms untraced queued, kernel counts), then Studio overview | QNX SDP 8.0.6 cross-compiled the native path, and the same paired experiment ran on QNX 8.0 under QEMU. Raw QNX_QEMU traces are in the repository. Hardware timing is still pending. |
| 2:00–2:20 | QNX Evidence view; checks PASS | The evidence report keeps method, measurements, provenance and limitations together. The QNX QEMU pair passes every independent check, including kernel provenance. Synthetic data stays synthetic. |
| 2:20–2:35 | Codelab | AFTERIMAGE is also a codelab: move a blocking preview off a periodic worker. Build, measure, decouple, compare. |
| 2:35–2:45 | Homepage close | AFTERIMAGE does not ask engineers to trust a screenshot. It gives them the evidence to investigate it. |

## Production notes

- Screen-recorded from the actual Studio at 1920×1080; the checked-in encode is 25 fps.
- Bundled `demo01` fixture; `SYNTHETIC` provenance visible in the host scenes.
- QNX 8.0 QEMU evidence card and QNX Evidence view are included; no fake target run.
- Narration generated from `media/cues.json`; final encode is the checked-in MP4.
- The QNX serial log, traces and build evidence are in `evidence/qnx/`.

## On-screen text

- “1 missed deadline”
- “8 skipped releases”
- “83.02 ms response · −75.02 ms slack”
- “0 late · 4 preview drops · queue depth 4”
- “SYNTHETIC — portable simulator, not QNX evidence”
- “QNX 8.0 QEMU · source QNX_QEMU · target qemu”
- “See the evidence, not a screenshot.”
