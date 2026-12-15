# Validation report — final local release candidate

Validated: 2026-12-14 (public release)  
Tree: public `main` at/after `318ba87` (submitted baseline); QNX QEMU release candidate

## Environment

- Windows 11, Node 24.19, npm 11.17, TypeScript 5.9, Vite 6.
- CMake 4.4.4, Ninja 1.13.2, MinGW gcc/g++ 16.2.
- Playwright 1.66, Chromium/Chrome.
- QNX SDP 8.0.6 (`qcc` 12.2.0, x86_64) and QEMU 11.1.0 on the same host.
- No authorized QNX hardware target.

## Commands and result

| Check | Command | Result |
|---|---|---|
| Native C tests | `npm run native:test` | 6/6 pass |
| TypeScript strict | `npm run typecheck` | pass |
| Unit tests | `npm test` | 29/29 pass |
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

- `afterimage-demo.mp4`: 164.7 s, 1920×1080, 25 fps, H.264/AAC, 6,007,124 bytes.
- Public YouTube: https://youtu.be/xiMubXj2ttg.
- SHA-256: `BAA9E1416C6FE0F94A3B31CD5F2564C53C7A6C957C45EAAA9550398323560176`.
- Production build contains the same video hash.
- Deck PDF regenerated from six 1280×720 slides.
- Current screenshots at 1440 and responsive 1024/768/390.

## Regression fixes verified

- Timeout jobs keep `ipc_status: timeout` instead of being overwritten to `ok`.
- Studio URL sync no longer rewrites `#/` or `#/docs` back to `#/studio`; covered by a Playwright test.
- Root `npm run analyze` and `npm run verify:trace` resolve paths from the repository root.
- Stopped-guarded large-array scans keep 200,000-job imports responsive.

## QNX 8.0 validation

| Check | Result |
|---|---|
| QNX SDP 8.0.6 install | Pass |
| `qcc` cross-compile, x86_64 | Pass (`-D_QNX_SOURCE`) |
| QNX 8.0 QEMU boot | Pass |
| Paired sync/queued run | Pass; raw `QNX_QEMU` traces |
| Independent checks | All PASS, including kernel provenance |
| QNX hardware | **Not run** |

Toolchain: `qcc` 12.2.0, target `gcc_ntox86_64`. Target: QNX 8.0 x86_64 under QEMU 11.1.0, 2 vCPU, 1 GiB RAM, TCG. Evidence: `evidence/qnx/` (traces, ELF header, build log, serial log, hashes).

## Clean-clone validation

A fresh clone of `a41e3e8` at `C:\Users\rhmna\AppData\Local\Temp\opencode\afterimage-clean3` passed; the docs-only commit after it changes no code.

- `npm ci`
- `npm run native:build` and `npm run native:test` (6/6)
- `npm test` (25/25 at historical a41e3e8; current suite 29/29)
- `npm run typecheck`
- `npm run build`
- `npm run e2e` (15/15)
- `npm run analyze -- evidence/qnx/qemu-sync.ndjson evidence/qnx/qemu-queued.ndjson`
- `npm run verify:trace -- --input evidence/qnx/qemu-queued.ndjson --policy policies/strict-qnx.json`
- Production video SHA-256 matched `web/public/afterimage-demo.mp4`

## Known unverified

- QNX hardware execution and BSP-specific timing.
- QNX hardware timer resolution and scheduling.
- Firefox/WebKit.

## Honesty

The bundled synthetic fixtures remain synthetic and are not QNX evidence. The separate `QNX_QEMU` traces were produced by the native engine under QEMU and pass every check. No QNX hardware performance claim is made; QEMU/TCG timing is virtualized. The public site serves this release; CI and Pages are green.
