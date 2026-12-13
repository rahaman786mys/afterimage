# Validation report — final local release candidate

Validated: 2026-12-14 (public release)  
Tree: public `main` at/after `6f85ba6`; functional candidate `ddeaf69` plus docs commits

## Environment

- Windows 11, Node 24.19, npm 11.17, TypeScript 5.9, Vite 6.
- CMake 4.4.4, Ninja 1.13.2, MinGW gcc/g++ 16.2.
- Playwright 1.66, Chromium/Chrome.
- No QNX SDP, `qcc`, authorized target or QNX QEMU.

## Commands and result

| Check | Command | Result |
|---|---|---|
| Native C tests | `npm run native:test` | 6/6 pass |
| TypeScript strict | `npm run typecheck` | pass |
| Unit tests | `npm test` | 22/22 pass |
| Browser + axe | `npm run e2e` | 15/15 pass |
| Production build | `npm run build` | pass |
| Regression pass | `npm run verify:trace -- --input fixtures/synthetic/queued.ndjson --policy policies/realtime.json` | exit 0 |
| Regression fail | `... sync.ndjson ...` | exit 1 |
| Regression inconclusive | `... --policy policies/strict-qnx.json` | exit 2 |
| Analysis CLI | `npm run analyze -- fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson` | exit 0 |

## Large-trace validation

| Jobs | Native pair generation | Queued trace | CLI analysis | Browser import | Result |
|---:|---:|---:|---:|---:|---|
| 10,000 | 75.5 ms | 5.4 MB | 692 ms | 384 ms | pass |
| 50,000 | 289.8 ms | 27.5 MB | 774 ms | 716 ms | pass |
| 200,000 | 1.12 s | 111.4 MB | 1.34 s | 2.06 s | pass |

The 200,000-job import used two 111–120 MB traces. Search for job 199,999 returned one row, selecting it opened `JOB 199999`, and the stroke rendered 2,400 visible segments (1,200 per architecture). Caps: 1,000,000 lines per file, 128 MB per file, 500 visible table rows with full-trace search.

## Browser-model equivalence

`web/src/analysis/simulation.ts` is compared exactly with the native portable fixtures for sync, queued, timeout and queue pressure. Job status, planned release, finish, IPC start/return, preview completion, queue status and service timestamps match.

## Media

- `afterimage-demo.mp4`: 165.000 s, 1920×1080, 30 fps, H.264/AAC, 5,495,058 bytes.
- Public YouTube: https://youtu.be/sWJ4lVCxaPU.
- SHA-256: `3BEECEF023BCBD34635CBD96D8BDFB743B3534C588FE5EF915BE022E5D0C8CF3`.
- Production build contains the same video hash.
- Deck PDF regenerated from six 1280×720 slides.
- Current screenshots at 1440 and responsive 1024/768/390.

## Regression fixes verified

- Timeout jobs keep `ipc_status: timeout` instead of being overwritten to `ok`.
- Studio URL sync no longer rewrites `#/` or `#/docs` back to `#/studio`; covered by a Playwright test.
- Root `npm run analyze` and `npm run verify:trace` resolve paths from the repository root.
- Stopped-guarded large-array scans keep 200,000-job imports responsive.

## Clean-clone validation

A fresh clone of `ddeaf69` at `C:\Users\rhmna\AppData\Local\Temp\opencode\afterimage-clean` passed:

- `npm ci`
- `npm run native:build` and `npm run native:test` (6/6)
- `npm test` (22/22)
- `npm run typecheck`
- `npm run build`
- `npm run e2e` (15/15)
- `npm run analyze`
- `npm run verify:trace` (exit 0)
- Production video SHA-256 matched `web/public/afterimage-demo.mp4`

Subsequent docs-only commits change no application code or fixtures.

## Known unverified

- QNX cross-compilation.
- QNX target/QEMU execution.
- QNX timer resolution and hardware timing.
- Firefox/WebKit.

## Honesty

All bundled timings are synthetic portable-simulator results. No QNX measurement is claimed. The public site now serves this release; CI and Pages are green.
