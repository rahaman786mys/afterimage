# SUBMISSION_STATUS

Status: **LOCAL RELEASE CANDIDATE — HOST DEMO ONLY — QNX TARGET VERIFICATION PENDING**

## Public state

- Public repository: https://github.com/rahaman786mys/afterimage
- Public HEAD: `15bd3cca3f4b406d258eb56c365962162dd63d89`
- Public site: https://rahaman786mys.github.io/afterimage/
- Public Studio: https://rahaman786mys.github.io/afterimage/#/studio
- The local upgrade (tour, interactive lab, policy builder, incident classes, current metrics/media) is **not pushed**; the public site still shows the older build.
- Local release candidate commit: `ddeaf69` (plus docs-only validation updates).
- Apache-2.0 is present in the repository.

## Verified locally on the final candidate

- 6 C tests pass.
- 22 analysis/policy/simulation/incident tests pass.
- TypeScript strict passes.
- Production build passes (JS 376.07 kB, CSS 47.44 kB).
- 15 Playwright tests pass (13 functional + 2 accessibility).
- No horizontal overflow at 320/390/768/1024/1366/1920.
- Paired demo: sync 1 late / 8 skipped; queued 0 late / 4 drops; queued median 2.05 ms; worst slack 5.95 ms.
- 200,000-job traces import and analyze in the browser and CLI; 1,000,000-line and 128 MB caps are enforced.
- 2:45 screen-recorded demo (`afterimage-demo.mp4`, 165.000 s, 1920×1080, 30 fps).
- Current screenshots and 6-slide presentation PDF.
- QNX backend/target provenance, bounded handoff accounting, independent trace checks and regression CLI.

## Implemented but unverified

- QNX native engine compile (`qcc`).
- QNX target/QEMU execution.
- Actual QNX scheduling capture and a raw QNX NDJSON pair.
- QNX timer resolution and hardware timing behavior.

## Requires owner action

- Review and approve the local commits; push and deploy Pages.
- Upload `afterimage-demo.mp4` publicly to YouTube (< 3 minutes) and provide the URL.
- Create the Devpost project, paste `submission/devpost.md`, choose **Developer Tooling & Host Tools**, add the codelab URL, accept the terms and submit.
- Final legal/publication approval.
- Optional: install QNX SDP 8.0/QEMU and replace synthetic evidence with `QNX_QEMU` / `QNX_HARDWARE` traces.

## Not done

- Push of the local candidate.
- Pages deployment of the local candidate.
- Public YouTube upload.
- Devpost submission.
- Native QNX execution.

## Honesty

The live demo is synthetic. No QNX performance, boot, or kernel-scheduling claim is made. The native path is source-complete but target-unverified on this host. Every synthetic trace stays labelled `SYNTHETIC`; the checks return `INCONCLUSIVE` when kernel provenance cannot be established.
