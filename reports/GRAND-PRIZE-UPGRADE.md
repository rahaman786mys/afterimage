# AFTERIMAGE — Grand Prize upgrade tracker

Updated: 2026-12-13  
Public HEAD: `15bd3cca3f4b406d258eb56c365962162dd63d89`  
Local state: **release candidate `ddeaf69` plus docs-only updates, not pushed**

## Deadline

Official rules: submission period ends **2026-12-15 14:00 ET / 19:00 UTC**.  
At 2026-12-13 15:24 UTC, approximately **51.6 hours** remained.

## Completed locally

- Explicit `--backend auto|portable|qnx` and `--target qemu|hardware|unknown`.
- Host auto is portable; QNX auto is native; explicit QNX fails if unavailable.
- `QNX_UNKNOWN` provenance; no silent fallback; backend/target metadata in traces.
- Queued completion includes bounded handoff; shared skip-on-overrun policy.
- TimerTimeout return checked; IPC error codes retained; IPC return timestamp preserved.
- Metrics: executed lateness, scheduled affected, preview drop rate with explicit denominators.
- Large-array extrema fixes; 500-row event table cap; 1,200-segment stroke downsampling.
- Parser cap raised to 1,000,000 lines; browser import cap set to 128 MB per file.
- Evidence checks: deadline arithmetic, queue bound, drop consistency, service order, stall, pair config, provenance.
- Shared timing-policy evaluator + `npm run verify:trace` + `policies/`.
- Guided tour (`#/studio?tour=1`), hash/deep-link sync, job link/incident export.
- Incident evidence classes (observed/configured/inferred/unknown/recommended).
- Interactive Failure Lab in the browser, differentially tested against native fixtures.
- Policy Builder in the Evidence view, using the same evaluator as the CLI.
- Screen-recorded 2:45 demo; current screenshots; 6-slide deck and PDF.
- 200,000-job traces generated/imported/analyzed; search and selection verified.
- Navigation fix: Studio no longer rewrites `#/` or `#/docs` back to `#/studio`.
- Root CLI path fix: `npm run analyze` / `npm run verify:trace` now resolve repository paths.

## Final verified state

- `npm test`: 22/22 pass across analysis, checks, policy, simulation and incident tests.
- `npm run e2e`: 15/15 pass (13 functional + 2 accessibility).
- `npm run native:test`: 6/6 pass.
- `npm run typecheck` and `npm run build`: pass.
- `npm run verify:trace`: exit 0 PASS / 1 FAIL / 2 INCONCLUSIVE as designed.
- 200,000-job: native pair generation 1.12 s; CLI 1.34 s; browser import 2.06 s.
- Production build includes the final video (SHA-256 verified).

## Remaining

### P0 — owner approval

1. Review the local commits and diff.
2. Approve push and Pages deployment.
3. Upload the 2:45 video to YouTube.
4. Submit on Devpost and accept the official terms.

### Blocked on environment

- QNX SDP 8.0 / `qcc`, an authorized QNX target or QNX QEMU are absent.
- Native QNX compile/run and hardware timing remain unverified.
- See `docs/QNX-SETUP-REQUIRED.md`.

## Honesty

The host demo is synthetic. No QNX execution, scheduling, boot or performance claim is made. Independent checks return `INCONCLUSIVE` when kernel provenance cannot be established.
