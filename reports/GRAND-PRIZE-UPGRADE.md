# AFTERIMAGE — Grand Prize upgrade tracker

Updated: 2026-12-14  
Public HEAD: `main` at/after verified code `9ef2c5b` (submitted baseline `318ba87`)  
State: **public release; QNX 8.0 QEMU verified; hardware pending**

## Deadline

Official rules: submission period ends **2026-12-15 14:00 ET / 19:00 UTC**.  
At 2026-12-13 15:24 UTC, approximately **51.6 hours** remained.

## Completed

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
- QNX SDP 8.0.6 install and `qcc` 12.2.0 cross-compile of the native engine.
- QNX 8.0 x86_64 QEMU execution; raw `QNX_QEMU` traces and build evidence in `evidence/qnx/`.
- QNX fixture pair selectable in the Studio (`qnxqemu01`).

## Final verified state

- `npm test`: 29/29 pass across analysis, checks, policy, simulation, incident and kernel-evidence tests.
- `npm run e2e`: 15/15 pass (13 functional + 2 accessibility).
- `npm run native:test`: 6/6 pass.
- `npm run typecheck` and `npm run build`: pass.
- `npm run verify:trace`: exit 0 PASS / 1 FAIL / 2 INCONCLUSIVE as designed.
- 200,000-job: native pair generation 1.12 s; CLI 1.34 s; browser import 2.06 s.
- Production build includes the final video (SHA-256 verified).
- QNX 8.0 QEMU: sync 1 late / 8 skipped; queued 0 late / 4 drops; all checks PASS including kernel provenance.

## Remaining

### Submitted

1. Devpost submission accepted on 2026-12-14.
2. Project page: https://devpost.com/software/qnx-loom
3. Edits remain available until 2026-12-15 14:00 ET / 19:00 UTC.

The public YouTube demo is live: https://youtu.be/xiMubXj2ttg

### Optional

- QNX hardware / BSP-specific verification; QEMU evidence is complete.
- See `docs/QNX-SETUP-REQUIRED.md` for a new host setup.

## Honesty

The bundled synthetic fixtures remain synthetic. The separate QNX QEMU traces were produced by the native engine under QEMU and pass every check. No QNX hardware performance, boot or scheduling claim is made; QEMU/TCG timing is virtualized.
