# Storyboard

| # | Duration | Asset | Motion | Caption |
|---|---:|---|---|---|
| 1 | 12 s | `assets/screenshots/stroke-pair-1440.png` over dark title | Slow 4% scale; coral marker pulses once | See the deadline you missed. |
| 2 | 18 s | `assets/screenshots/studio-overview-1440.png` | Cursor highlights metric row | 400 jobs · 1 late · 8 skipped · 4 drops |
| 3 | 20 s | `assets/screenshots/studio-explorer-1440.png` | Click JOB 160; inspector slides in | 83.02 ms response · −75.02 ms slack |
| 4 | 18 s | `assets/screenshots/studio-timeline-1440.png` | Scroll to timeline; highlight amber skipped blocks and queued dots | one late job, eight skipped releases |
| 5 | 20 s | `assets/screenshots/studio-comparison-1440.png` | Highlight p95 bars and drops | the trade-off is the product |
| 6 | 20 s | `assets/screenshots/studio-experiment-1440.png` + terminal capture | Copy command; run portable engine; show summary | SYNTHETIC · portable simulator |
| 7 | 20 s | QNX source still (`native/qnx/qnx_engine.c`) | Highlight `ChannelCreate`, `MsgReceive`, `MsgReply`, `TimerTimeout`, `MsgSend` | source-complete · target-unverified |
| 8 | 20 s | `assets/screenshots/studio-evidence-1440.png` | Scroll to method/limits | provenance, method, limits |
| 9 | 20 s | `assets/screenshots/site-1440.png` + `docs-codelab-1440.png` | Crossfade | codelab: move a blocking preview |
| 10 | 17 s | Social card / closing card | Logo and tagline | See the evidence, not a screenshot. |

## Capture checklist

- [x] Studio at 1440×900.
- [x] `SYNTHETIC` chip visible.
- [x] Job 160 selected and inspector visible.
- [x] Timeline with skipped blocks and preview drops.
- [x] Evidence report.
- [x] Experiment lab command.
- [ ] Terminal recording of the portable engine (to capture).
- [ ] Final narration and mix.
- [ ] 1920×1080 encode, < 3:00, public YouTube.

## Missing scenes

Only the terminal run and final narration/encode are missing from the checked-in assets. The native QNX target scene is **not** missing by accident — it cannot be captured without QNX SDP/target; the video shows the native source and says verification is pending.
