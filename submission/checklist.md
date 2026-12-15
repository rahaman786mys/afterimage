# Submission checklist

Status: **PUBLIC RELEASE — QNX 8.0 QEMU VERIFIED — HARDWARE PENDING**

## Completed and verified

- [x] Public product name/tagline/category selected.
- [x] Host engine builds with CMake; 6 C tests pass.
- [x] Web app type-checks; 29 analysis/policy/simulation/incident/kernel-evidence tests pass.
- [x] Production build succeeds.
- [x] 15 Playwright tests pass (homepage, studio, late job, import, lab, evidence checks, policy builder, deep link, hash navigation, Studio exit links, guided tour, viewports, axe).
- [x] Paired fixtures: sync 1 late/8 skipped; queued 0 late/4 drops.
- [x] Signature stroke, timeline, inspector, comparison, import, evidence export, interactive lab, policy builder.
- [x] Docs: README, architecture, research, QNX integration, schema, method, codelab, regression, benchmarks, limitations, QNX setup, troubleshooting.
- [x] Apache-2.0 LICENSE and NOTICE.
- [x] 16:9 HTML/PDF deck (6 slides).
- [x] 2:45 screen-recorded demo, locally and publicly verified.
- [x] Current screenshots and 200,000-job trace validation.
- [x] QNX SDP 8.0.6 cross-compile (`qcc` 12.2.0, x86_64).
- [x] QNX 8.0 x86_64 QEMU execution; raw `QNX_QEMU` traces in `evidence/qnx/`.
- [x] QNX pair selectable in the Studio (`qnxqemu01`) and all checks PASS.
- [x] Branding: logo, favicon, social preview.
- [x] Submission copy, evidence map, judge Q&A.

## Implemented but unverified

- [ ] QNX hardware execution and BSP-specific timing.
- [ ] QNX hardware timer resolution and scheduling.

## Requires user action

- [x] Public GitHub repository `rahaman786mys/afterimage` at/after verified code `dbc57b2` (submitted baseline `318ba87`).
- [x] Confirm GitHub About shows Apache-2.0 (detected).
- [x] Push the release candidate; Pages deployed; live tour/lab/policy/video verified.
- [x] Public YouTube upload exists: https://youtu.be/xiMubXj2ttg (earlier cut).
- [x] Create the Devpost project, paste the submission copy, and select Developer Tooling & Host Tools.
- [x] Codelab URL available: https://github.com/rahaman786mys/afterimage/blob/main/docs/CODELAB.md.
- [x] Accept the official terms and submit: https://devpost.com/software/qnx-loom
- [ ] Optional: QNX hardware/BSP verification; QEMU evidence is already captured in `evidence/qnx/`.

## Before pressing Submit

- [x] Repository public and license visible at top.
- [x] CI `host` job runs `npm ci`, tests, typecheck and build (green on the current public commit).
- [x] `native/build` is not committed; build instructions work.
- [x] Local demo video shows the running Studio, uses current 2.05 ms values, and clearly labels synthetic data.
- [ ] Replace the public YouTube cut with the corrected MP4 (owner-only); repo/site video is current.
- [x] Devpost page embeds the public YouTube URL (verified 2026-12-15).
- [x] Pages deployed; tour/lab/policy/incident views verified on the live site.
- [x] QNX QEMU execution is backed by `evidence/qnx/`; no QNX hardware claim is made.
- [x] Links in README/Devpost resolve.
- [x] Devpost category = Developer Tooling & Host Tools (owner submission).
- [x] Codelab bonus field points to the tutorial.
- [x] Final legal/publication approval from the owner (submitted 2026-12-14).
