# Submission checklist

Status: **HOST DEMO ONLY — QNX TARGET VERIFICATION PENDING**

## Completed and verified

- [x] Public product name/tagline/category selected.
- [x] Host engine builds with CMake; 6 C tests pass.
- [x] Web app type-checks; 8 analysis tests pass.
- [x] Production build succeeds.
- [x] 9 Playwright tests pass (homepage, studio, late job, import, lab, deep link, 320–1920 overflow, axe).
- [x] Paired fixtures: sync 1 late/8 skipped; queued 0 late/4 drops.
- [x] Signature stroke, timeline, inspector, comparison, import, evidence export, lab commands.
- [x] Docs: README, architecture, research, QNX integration, schema, method, codelab, benchmarks, limitations.
- [x] Apache-2.0 LICENSE and NOTICE.
- [x] 16:9 HTML/PDF deck (6 slides).
- [x] Branding: logo, favicon, social preview.
- [x] Submission copy, evidence map, judge Q&A.

## Implemented but unverified

- [ ] Native QNX 8.0 compile (no qcc/SDP).
- [ ] Native QNX target/QEMU execution (no target/QEMU).
- [ ] Actual QNX scheduling capture.
- [ ] QNX raw NDJSON pair.

## Requires user action

- [x] Create/push the public GitHub repository `rahaman786mys/afterimage` (temporary, commit `ab6a818`).
- [x] Confirm GitHub About shows Apache-2.0 (detected).
- [ ] Upload the final video publicly to YouTube (< 3 minutes).
- [ ] Create the Devpost project and paste the submission copy.
- [x] Codelab URL available: https://github.com/rahaman786mys/afterimage/blob/main/docs/CODELAB.md.
- [ ] Accept the official terms and submit.
- [ ] Optional: install QNX SDP/QEMU and replace synthetic evidence with measured QNX traces.

## Before pressing Submit

- [ ] Repository public and license visible at top.
- [x] CI `host` job runs `npm ci`, tests, typecheck and build (green).
- [ ] `native/build` is not committed; build instructions work.
- [ ] Video shows the running Studio and clearly labels synthetic data.
- [ ] No QNX execution is claimed.
- [ ] Links in README/Devpost resolve.
- [ ] Devpost category = Developer Tooling & Host Tools.
- [ ] Codelab bonus field points to the tutorial.
- [ ] Final legal/publication approval from the owner.
