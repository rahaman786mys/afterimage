# BUILD_STATE

Updated: 2026-12-14 (submitted)

## Status

**SUBMITTED — QNX 8.0 QEMU VERIFIED — HARDWARE PENDING**

- Public repository: https://github.com/rahaman786mys/afterimage
- Public `main`: submitted baseline `318ba87`; current evidence fix `ad4ed89`.
- Devpost: **SUBMITTED** — https://devpost.com/software/qnx-loom
- Public site: https://rahaman786mys.github.io/afterimage/
- Pages deployment: **success**; live QNX fixture, QNX checks, video, tour, lab and policy views verified.
- QNX SDP 8.0.6 installed at `C:\Users\rhmna\qnx800`; `qcc` 12.2.0 cross-compiles the native engine.
- QNX 8.0 x86_64 executed under QEMU 11.1.0; raw `QNX_QEMU` traces are in `evidence/qnx/`.
- QNX hardware and BSP-specific timing are not tested.

## Completed

- C11 portable simulator and source-complete native QNX engine.
- Explicit `--backend auto|portable|qnx` and `--target qemu|hardware|unknown`.
- `QNX_UNKNOWN` provenance; explicit QNX never silently falls back.
- Bounded handoff cost in queued completion; shared skip-on-overrun policy.
- TimerTimeout return checked; IPC error codes and return timestamps retained.
- Explicit metric denominators: executed lateness, scheduled affected, preview drop rate.
- Large-array extrema fixes; 500-row event-table cap; 1,200-segment stroke downsampling.
- 1,000,000-line parser cap and 128 MB per-file browser import cap.
- Independent trace checks shown in Evidence (including `INCONCLUSIVE` kernel provenance).
- Shared timing-policy evaluator: Studio Policy Builder + `verify:trace` CLI.
- Incident evidence classes and incident export; Guided tour at `#/studio?tour=1`.
- Interactive Failure Lab in the browser, differentially tested against the native fixtures.
- Hash/deep-link synchronization, including leaving Studio for the site/docs.
- Screen-recorded 2:45 demo; current screenshots; 6-slide deck and PDF.
- 29 analysis/policy/simulation/incident/kernel-evidence tests; 15 Playwright tests; 6 C tests.
- 200,000-job traces verified end-to-end (limit, search, selection, rendering).
- QNX SDP 8.0.6 cross-compile and QNX 8.0 QEMU execution; raw traces, ELF header and build log in `evidence/qnx/`.
- Public CI and Pages runs: success.

## Current verified state

| Check | Result |
|---|---|
| Native C tests | 6 / 6 pass |
| TypeScript strict | Pass |
| Unit tests (Vitest) | 29 / 29 pass |
| Playwright (Chromium + axe) | 15 / 15 pass |
| Production build | Pass |
| JS / CSS | 376.78 kB / 47.44 kB |
| 200,000-job native pair generation | 1.12 s |
| 200,000-job CLI analysis | 1.34 s |
| 200,000-job browser import | 2.06 s |
| Public video SHA-256 | matches local |
| QNX 8.0 cross-compile | Pass (`qcc` 12.2.0, x86_64) |
| QNX 8.0 QEMU execution | Pass (`QNX_QEMU`, 400-job pair) |
| QNX hardware | **Not run** |

## Remaining

1. Monitor the submission until 2026-12-15 14:00 ET / 19:00 UTC; edits are allowed until then.
2. Optional QNX hardware / BSP verification; QEMU evidence is in `evidence/qnx/`.
3. Optional P1: multi-pair baseline diffing, a full benchmark suite.

## Commands that work

```bash
npm install
npm run dev
npm run build
npm test
npm run typecheck
npm run native:build
npm run native:test
npm run e2e
npm run analyze -- fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
npm run verify:trace -- --input fixtures/synthetic/queued.ndjson --policy policies/realtime.json
node scripts/generate-fixtures.mjs
node scripts/render-presentation.mjs
```

## Important paths

- `native/qnx/qnx_engine.c` — native QNX path.
- `native/src/portable.c` — synthetic backend.
- `web/src/analysis/metrics.ts` — metric denominators.
- `web/src/analysis/policy.ts` — shared policy evaluator.
- `web/src/analysis/simulation.ts` — browser model.
- `web/src/visualization/StrokePair.tsx` — signature drawing.
- `web/src/studio/Studio.tsx` — Studio views and hash synchronization.
- `presentation/afterimage-deck.pdf`.
- `submission/devpost.md`.
- `docs/QNX-SETUP-REQUIRED.md`, `docs/TROUBLESHOOTING.md`.

## Failed approaches / fixes

- PowerShell text replacement corrupted UTF-8; fixed with a Node UTF-8 pass.
- Timeline colored the queued row using the sync status; fixed per trace.
- Worst-slack metric initialized at 0; fixed to the minimum over measured jobs.
- Terminal card expanded the mobile page; fixed with overflow constraints.
- Timeout jobs were written as `ipc_status: ok`; fixed to retain `timeout`.
- Studio URL sync rewrote `#/` and `#/docs` back to `#/studio`; fixed and covered by an E2E test.
- Naive full-array scans froze large imports; fixed with bounded extrema loops and table caps.

## Known limitations

- QNX 8.0 x86_64 was verified under QEMU; hardware targets and BSP-specific timing remain unverified.
- Synthetic data is not QNX evidence; the QNX QEMU traces are separately labelled `QNX_QEMU`.
- QEMU/TCG timing includes emulation and is not a hardware benchmark.
- Results are workload-specific; no universal architecture winner.
- Firefox/WebKit are not part of the current verification run.

## Human-only requirements

- Monitor the submitted Devpost project until the deadline.
- Optional QNX SDP/target access for hardware verification.
