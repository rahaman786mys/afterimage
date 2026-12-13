# AGENT HANDOVER

Updated: 2026-12-13 (final local release candidate)

## Repository

- Path: `C:\Users\rhmna\AppData\Local\Temp\opencode\afterimage`
- Branch: `main`
- Public HEAD: `15bd3cca3f4b406d258eb56c365962162dd63d89`
- Local state: release candidate `ddeaf69` plus a docs-only validation commit, **not pushed**.
- Clean clone of `ddeaf69` passed the complete host verification suite.
- Do not reset, clean, or overwrite unrelated work.

## Environment

- Windows 11, Node 24.19, npm 11.17, TypeScript 5.9, Vite 6.
- CMake 4.4.4, Ninja 1.13.2, MinGW gcc/g++ 16.2.
- Playwright 1.66 with Chrome.
- No QNX SDP, `qcc`, authorized target or QNX QEMU.
- `D:\BUGGGGYYYYYY\qnx-analyze` is not a QNX SDK.

## Final verified state

- `npm test`: 22/22 pass.
- `npm run e2e`: 15/15 pass.
- `npm run native:test`: 6/6 pass.
- `npm run typecheck`: pass.
- `npm run build`: pass (JS 376.07 kB, CSS 47.44 kB).
- `npm run analyze`: pass.
- `npm run verify:trace`: exit 0 / 1 / 2 as designed.
- 200,000-job traces: native pair 1.12 s, CLI 1.34 s, browser import 2.06 s.
- Video SHA-256 matches between `afterimage-demo.mp4`, `web/public/` and the production build.

## Clean-clone validation

A fresh clone of `ddeaf69` at `C:\Users\rhmna\AppData\Local\Temp\opencode\afterimage-clean` passed `npm ci`, native build/test, 22 unit tests, typecheck, production build, 15 Playwright tests, CLI analysis and `verify:trace`. The docs-only commit after it does not change code.

## What changed in this candidate

- Explicit backend (`auto|portable|qnx`) and target (`qemu|hardware|unknown`) provenance; `QNX_UNKNOWN`; no silent fallback.
- Bounded handoff in queued completion; shared skip-on-overrun policy.
- Timeout provenance preserved; IPC return timestamp retained.
- Explicit metric denominators; large-array performance fixes; 500-row table cap; 1,200-segment stroke aggregation.
- 1,000,000-line parser cap; 128 MB per-file import cap.
- Independent trace checks, timing-policy evaluator, and `verify:trace` CLI.
- Interactive Failure Lab, Policy Builder, incident evidence classes, guided tour.
- Hash/deep-link synchronization; fixed Studio escape to `#/` and `#/docs`.
- Root CLI scripts fixed to resolve repository-relative paths.
- New screenshots, screen-recorded 2:45 video, deck PDF.
- Final truthful status/validation docs.

## Verification commands

```powershell
cd C:\Users\rhmna\AppData\Local\Temp\opencode\afterimage
npm test
npm run native:test
npm run typecheck
npm run e2e
npm run build
npm run analyze -- fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
npm run verify:trace -- --input fixtures/synthetic/queued.ndjson --policy policies/realtime.json
```

## Remaining

1. Owner review of the local commits and diff.
2. Owner approval to push and deploy Pages.
3. Owner upload of `afterimage-demo.mp4` to YouTube (2:45).
4. Owner Devpost submission and terms acceptance.
5. Optional QNX SDP/target/QEMU verification; see `docs/QNX-SETUP-REQUIRED.md`.

Do **not** push, deploy, upload or submit without explicit owner approval.

## Important files

- `native/src/main.c` — backend resolution.
- `native/src/config.c` — CLI/provenance parsing.
- `native/src/portable.c` — synthetic queue/handoff model.
- `native/qnx/qnx_engine.c` — native QNX path.
- `web/src/analysis/metrics.ts` — denominators.
- `web/src/analysis/policy.ts` — shared policy evaluator.
- `web/src/analysis/checks.ts` — independent trace checks.
- `web/src/analysis/simulation.ts` — browser model.
- `web/src/studio/Studio.tsx` — views/hash sync.
- `web/src/studio/PolicyBuilder.tsx`, `web/src/studio/Tour.tsx`.
- `tools/verify-trace.ts`, `policies/`.
- `reports/VALIDATION.md`, `TEST_RESULTS.md`, `BUILD_STATE.md`, `SUBMISSION_STATUS.md`.
- `submission/devpost.md`, `submission/checklist.md`.
