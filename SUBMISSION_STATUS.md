# SUBMISSION_STATUS

Status: **SUBMITTED — QNX 8.0 QEMU VERIFIED — HARDWARE PENDING**

## Devpost submission

- **Status:** **SUBMITTED** to the QNX Global Hackathon
- **Project page:** https://devpost.com/software/qnx-loom
- **Category:** Developer Tooling & Host Tools
- **Submitted:** 2026-12-14 (owner accepted the Official Rules and Devpost Terms)
- Edits remain available until **2026-12-15 14:00 ET / 19:00 UTC**.

## Public state

- Public repository: https://github.com/rahaman786mys/afterimage
- Public `main`: release candidate at/after `e11ff24` (QNX QEMU release candidate).
- Public site: https://rahaman786mys.github.io/afterimage/
- Public Studio: https://rahaman786mys.github.io/afterimage/#/studio
- CI and Pages: **green**.
- Public site now includes the guided tour, Interactive Failure Lab, Policy Builder, incident classes, the `qnxqemu01` QNX fixture and current 4.77/3.86 ms QNX metrics.
- QNX fixture live checks: provenance `QNX · QEMU`, all seven independent checks PASS, queued strict-QNX policy PASS, zero console errors.
- Public video SHA-256: `F280588E7C7AB325AE0E4DC19AE1AB155A504E7487EAF755C444992B9898D225` (matches local).
- Public YouTube demo: https://youtu.be/BjAB0ckYWlw (2:45, public).
- QNX 8.0.6 cross-compile and QNX 8.0 x86_64 QEMU execution: raw `QNX_QEMU` traces, ELF header, build log and serial capture in `evidence/qnx/`.
- Apache-2.0 is present in the repository.

## Verified locally and on the public site

- 6 C tests pass.
- 25 analysis/policy/simulation/incident/QNX-evidence tests pass.
- TypeScript strict passes.
- Production build passes (JS 376.78 kB, CSS 47.44 kB).
- 15 Playwright tests pass (13 functional + 2 accessibility).
- No horizontal overflow at 320/390/768/1024/1366/1920.
- Paired demo: sync 1 late / 8 skipped; queued 0 late / 4 drops; queued median 2.05 ms; worst slack 5.95 ms.
- 200,000-job traces import and analyze in the browser and CLI; 1,000,000-line and 128 MB caps are enforced.
- 2:45 screen-recorded demo (`afterimage-demo.mp4`, 165.000 s, 1920×1080, 30 fps).
- Current screenshots and 6-slide presentation PDF.
- QNX backend/target provenance, bounded handoff accounting, independent trace checks and regression CLI.
- QNX 8.0 QEMU run: sync 1 late / 8 skipped; queued 0 late / 4 drops; all independent checks PASS including kernel provenance.
- Live checks: homepage, guided tour, policy builder, interactive lab and deployed video all verified; no console errors.

## Implemented but unverified

- QNX hardware execution and BSP-specific timing.
- QNX hardware timer resolution and scheduling behavior.

## Requires owner action

- Monitor the submission until the deadline; edits are allowed until 2026-12-15 14:00 ET / 19:00 UTC.
- Optional: QNX hardware/BSP verification; QNX QEMU evidence is already captured.

## Not done

- QNX hardware execution.

## Honesty

The bundled default fixtures are synthetic; the separate QNX QEMU traces declare `QNX_QEMU`, were produced by the native engine under QEMU, and pass the independent checks. No QNX hardware performance, boot, or kernel-scheduling claim is made. QEMU/TCG timing is virtualized.
