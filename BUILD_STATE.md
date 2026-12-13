# BUILD_STATE

Updated: 2026-12-14 (public release)

## Status

**PUBLIC RELEASE — HOST DEMO ONLY — QNX TARGET VERIFICATION PENDING**

- Public repository: https://github.com/rahaman786mys/afterimage
- Public `main`: release candidate at/after `6f85ba6` (functional candidate `ddeaf69` plus docs commits).
- Public site: https://rahaman786mys.github.io/afterimage/
- Pages deployment: **success**; live video, tour, lab and policy views verified.
- No QNX SDP, `qcc`, authorized target or QNX QEMU exists on this host.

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
- 22 analysis/policy/simulation/incident tests; 15 Playwright tests; 6 C tests.
- 200,000-job traces verified end-to-end (limit, search, selection, rendering).
- Public CI and Pages runs: success.

## Current verified state

| Check | Result |
|---|---|
| Native C tests | 6 / 6 pass |
| TypeScript strict | Pass |
| Unit tests (Vitest) | 22 / 22 pass |
| Playwright (Chromium + axe) | 15 / 15 pass |
| Production build | Pass |
| JS / CSS | 376.07 kB / 47.44 kB |
| 200,000-job native pair generation | 1.12 s |
| 200,000-job CLI analysis | 1.34 s |
| 200,000-job browser import | 2.06 s |
| Public video SHA-256 | matches local |
| QNX compile/target | **Not run** |

## Remaining

1. Owner upload of the 2:45 video to YouTube and Devpost submission.
2. Final terms/legal approval for the Devpost submission.
3. Optional QNX SDP 8.0 / target / QEMU verification; see `docs/QNX-SETUP-REQUIRED.md`.
4. Optional P1: multi-pair baseline diffing, a full benchmark suite.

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

- No QNX SDK/target/QEMU; no native run.
- Synthetic data is not QNX evidence.
- Results are workload-specific; no universal architecture winner.
- QNX timer resolution, scheduling and boot behavior are unverified.
- Firefox/WebKit are not part of the current verification run.

## Human-only requirements

- YouTube upload.
- Devpost submission and terms acceptance.
- Optional QNX SDP/target access for native verification.
