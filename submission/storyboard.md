# Final demo storyboard — 2:45 screen recording

This describes the checked-in `afterimage-demo.mp4` (164.7 s, 1920×1080, 25 fps). It replaces the earlier static-slide storyboard.

| # | Time | Duration | Picture | Narration beat |
|---:|---|---:|---|---|
| 1 | 0:00–0:12 | 12 s | Homepage hero and paired stroke; cursor enters | A QNX system can build cleanly and still miss a deadline. |
| 2 | 0:12–0:30 | 18 s | Problem section; invisible wait, omitted timeline, cost of decoupling | One stall: one missed deadline, eight releases gone. |
| 3 | 0:30–0:42 | 12 s | Studio overview; metric row and selected incident | One late job, eight skipped, four dropped previews. |
| 4 | 0:42–1:00 | 18 s | Trace Explorer; click the late gap, inspector opens | Job 160: 83.02 ms response, −75.02 ms slack. |
| 5 | 1:00–1:14 | 14 s | Execution timeline; skipped releases and queued drops | The timeline separates a late job from a skipped release. |
| 6 | 1:14–1:20 | 6 s | Comparison view; response and drop trade-off | The queued run keeps deadlines at a measured cost. |
| 7 | 1:20–1:40 | 20 s | Current Experiment view; generated command and interactive lab | One command, one schema; host model and QNX QEMU use the same experiment. |
| 8 | 1:40–2:00 | 20 s | QNX QEMU evidence card (4.45 ms traced sync / 3.86 ms untraced queued, kernel counts), then Studio overview | QNX SDP 8.0.6 cross-compiled; the native engine ran on QNX 8.0 QEMU. |
| 9 | 2:00–2:20 | 20 s | QNX Evidence view; all independent checks PASS | Method, provenance, checks and limits; hardware timing is pending. |
| 10 | 2:20–2:35 | 15 s | Codelab | Move a blocking preview off a periodic worker. |
| 11 | 2:35–2:45 | 10 s | Return to homepage; closing thesis | See the evidence, not a screenshot. |

Total: **164.7 s**. Times match `media/cues.json` and `media/record-tour.mjs`.

## Production status

- [x] Screen-recorded from the actual Studio at 1920×1080; the checked-in encode is 25 fps.
- [x] `SYNTHETIC` provenance visible in the Studio scenes.
- [x] Job 160 selected; inspector and timeline shown.
- [x] Experiment command, QNX QEMU evidence and codelab shown.
- [x] QNX 8.0 QEMU execution shown; no fake target run.
- [x] Narration generated from `media/cues.json` and mixed.
- [x] Encoded H.264/AAC, 164.7 s, 4,029,673 bytes.
- [x] Frames checked at 20 s, 60 s, 100 s, 125 s and 140 s.
- [x] Public YouTube upload: https://youtu.be/Wnlt-tMTRLs

## Not included

- A terminal B-roll of the portable engine; the Studio experiment view and QNX evidence card carry that information.
- A QNX hardware run. Hardware timing and BSP-specific scheduling are not tested; QNX QEMU execution is shown.
