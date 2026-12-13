# SUBMISSION_STATUS

Status: **HOST DEMO ONLY — QNX TARGET VERIFICATION PENDING**

## Published / verified

- Public repo: https://github.com/rahaman786mys/afterimage
- Apache-2.0 detected by GitHub.
- Live site: https://rahaman786mys.github.io/afterimage/
- Studio: https://rahaman786mys.github.io/afterimage/#/studio
- CI (`host` + `native`): green.
- Pages deployment: green.
- Demo video in repo: `afterimage-demo.mp4` (2:45, 1920×1080).
- Temporary website includes the video at `/afterimage/afterimage-demo.mp4`.

## Verified locally

- 6 C tests pass.
- 8 analysis tests pass.
- TypeScript strict passes.
- Production build passes.
- 9 Playwright tests pass (functional + accessibility).
- No horizontal overflow at 320/390/768/1024/1366/1920.
- Paired demo: sync 1 late/8 skipped; queued 0 late/4 drops.
- 6-slide presentation PDF and 10-scene 165 s video rendered.

## Implemented but unverified

- QNX native engine compile (`qcc`).
- QNX target/QEMU execution.
- Actual QNX scheduling capture and raw QNX NDJSON pair.

## Requires user action

- Upload `afterimage-demo.mp4` publicly to YouTube (< 3 minutes) and provide the URL.
- Create the Devpost project, paste `submission/devpost.md`, set category **Developer Tooling & Host Tools**, add the codelab URL, accept the official terms and submit.
- Final legal/publication approval.
- Optional: install QNX SDP 8.0/QEMU and replace synthetic evidence with `QNX_QEMU` / `QNX_HARDWARE` traces.

## Not done

- Devpost submission.
- Public YouTube upload.
- Native QNX execution.

## Honesty

The live demo is synthetic. No QNX performance, boot, or kernel-scheduling claim is made. The native path is source-complete but target-unverified on this host.
