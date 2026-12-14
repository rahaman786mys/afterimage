# Devpost update — kernel trace (paste-ready)

The repo, the live Studio and the screenshots are already updated. This file is the handoff for
the Devpost page, which needs your account (I am not logged in).

## What changed in the product

- The QNX run now carries a **captured kernel trace**: `tracelogger` (5,322 THREAD + 1,518 COMM
  events), `traceprinter`, and `tools/kernel-trace.ts`.
- The Studio shows **Kernel IPC**, **Kernel states** and **Kernel residual** for each completed
  job when the `qnxqemu01` fixture is loaded.
- 392/392 requests pair with kernel SND/REC/REPLY events; median residual 0 ns, p95 21 us.
- Method and limits: `docs/KERNEL_TRACE.md`.

## Steps

1. Log in to Devpost and open the project editor for
   `https://devpost.com/software/qnx-loom`.
2. Replace the **Story** with the current `submission/devpost-about.md`
   (it now has the kernel paraphrase, the kernel build bullet and the extra accomplishment).
3. Add these images to the gallery, in this order:
   - `assets/branding/studio-kernel-overview.png`
   - `assets/branding/studio-kernel-inspector.png` — the one that shows the three kernel rows
   - `assets/branding/studio-kernel-comparison.png`
4. Optional: upload `media/kernel-trace-walkthrough.mp4` (16 s) to YouTube and add it to the
   description as a second link. The main 2:45 video stays as the submission video.
5. Keep the built-with tags and the repo link unchanged.

## If you only do one thing

Replace the Story. The old text still lists "Import native QNX kernel traces" under *What is next*,
which is now done; the updated file removes that line and adds the kernel evidence.
