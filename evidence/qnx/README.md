# QNX 8.0 QEMU execution evidence

Status: **QNX 8.0 QEMU EXECUTED — x86_64**  
Hardware target: **not tested**

This directory contains the first real QNX execution of AFTERIMAGE's native engine. The bundled synthetic fixtures remain synthetic; these traces declare `"source": "QNX_QEMU"` and `"target": "qemu"`.

## Toolchain

- Host: Windows 11 x86_64
- QNX SDP: **8.0.6 (GA8.0.6)**, installed at `C:\Users\rhmna\qnx800`
- Compiler: `qcc` **12.2.0**, target `gcc_ntox86_64`
- Build command: `native\build-qnx-windows.cmd`
- Feature macro: `_QNX_SOURCE` (required for `CLOCK_MONOTONIC` in QNX libc)

## Build artifact

- `afterimage-run-qnx-x86_64` (36,312 bytes)
- ELF64, little-endian, x86-64, QNX stack note
- SHA-256 `202E2AAAE3699CF6A3ABEB43285BCA04F134392CDDC44F5C4C6E6513DDB2CEFB`
- Build ID `725ed94c35ad33835fd78aa26e91b1a4`

`readelf.txt` contains the ELF header and QNX note. `build.log` records the command and toolchain. The binary is provided as build evidence; it was run only inside the QEMU target below.

The non-trace `afterimage-run-qnx-x86_64` predates the `TraceEvent` instrumentation and produced the untraced control pair. The included `native/qnx/qnx_engine.c` builds the trace-enabled variant (`afterimage-run-qnx-trace-x86_64`), whose hash is also in `SHA256SUMS.txt`. Both binaries are retained as the exact artifacts behind the two evidence runs.

Both ELF artifacts were captured before post-evidence hardening (CLI input validation, JSON run-id escaping, warm-up accounting and atomic `origin_ns` publication). The default-path configuration used for this evidence — valid inputs, no warm-up — is behaviorally unchanged. QNX per-job `queue_depth` was sampled immediately before enqueue in the captured run; summary max depth is cross-checked. Rebuild from the current `native/` source for the hardened CLI.

## QEMU target

- QEMU **11.1.0** on Windows
- Image built with QNX `mkqnximage` (`--type=qemu --arch=x86_64`)
- 2 vCPU, 1 GiB RAM, no KVM (TCG emulation)
- QNX boot string: `QNX noname 8.0.0 2026/10/30-09:10:05EDT x86pc x86_64`
- The engine was placed in `/usr/bin/afterimage-run` inside the image; `post_startup.sh` ran the sync and queued experiments automatically.

## Runs

Both runs use pair `qnxqemu01`, 400 jobs, 10 ms period, 8 ms deadline, 80 ms stall at job 160, 250 ms timeout, queue capacity 4.

| Trace | Source | Late | Skipped | Drops | Median | P95 | Worst slack |
|---|---|---:|---:|---:|---:|---:|---:|
| `qemu-sync.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 4.77 ms | 5.59 ms | −77.89 ms |
| `qemu-queued.ndjson` | `QNX_QEMU` | 0 | 0 | 4 | 3.86 ms | 4.69 ms | 2.49 ms |
| `qemu-sync-trace.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 4.45 ms | 5.37 ms | −76.43 ms |
| `qnx-pressure-sync.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 5.07 ms | 6.07 ms | −76.54 ms |
| `qnx-pressure-queued.ndjson` | `QNX_QEMU` | 0 | 0 | 6 | 3.42 ms | 4.54 ms | 1.37 ms |

`qemu-sync.ndjson` + `qemu-queued.ndjson` are the untraced same-boot control pair. `qemu-sync-trace.ndjson` is a separate kernel-traced replication used by the Studio so thread states are available; it is not the control pair.  
`qnx-pressure-*` is a second QNX QEMU workload with queue capacity 2; it is NDJSON-only (no kernel trace for this run) and is selectable in the Studio as `qnxqemu02`.  
Raw serial capture: `qemu-serial.log` (contains boot log and both NDJSON dumps).  
Hashes: `SHA256SUMS.txt`.

## Verification

```bash
npm run analyze -- evidence/qnx/qemu-sync.ndjson evidence/qnx/qemu-queued.ndjson
npm run verify:trace -- --input evidence/qnx/qemu-queued.ndjson --policy policies/strict-qnx.json
```

The analysis reports `QNX_QEMU (qnx-native)`. The strict-QNX policy passes. `runChecks` reports `Kernel provenance: PASS` because the trace declares QNX 8.0 on QEMU.

## Limits

- This is **QEMU/TCG**, not hardware. Timing includes emulation and is not a QNX hardware performance claim.
- One paired run, not a statistical benchmark. Results are workload-specific.
- QNX hardware, BSP-specific scheduling and hardware timer resolution remain untested.
- The QNX SDP is used under the QNX Everywhere non-commercial license. No SDK files or license keys are redistributed.

## Kernel trace (second evidence source)

The same synchronous experiment was captured with the QNX kernel tracer, decoded with
`traceprinter`, and aligned to the run's NDJSON. This is independent of the engine's own
timestamps.

- Trace-enabled build: `afterimage-run-qnx-trace-x86_64` (same engine plus `TraceEvent` phase calls)
- Run records: `qemu-sync-trace.ndjson`
- Kernel events: `kernel-thread-qemu.txt` (5,322 THREAD), `kernel-comm-qemu.txt` (1,518 COMM)
- Decoded stream: `kernel-events.ndjson`
- Summary and correlation: `kernel-summary.json`
- Method and limitations: `docs/KERNEL_TRACE.md`

| Metric | Value |
|---|---:|
| Kernel | QNX 8.0.0, kernel 2.8.0, 2 vCPU |
| Trace window | 4.25 s of a 10 s capture |
| Requests paired | 392 / 392 completed jobs |
| Residual median | 0 ns |
| Residual p95 | 21,146 ns |
| Residual max | 70,014 ns |

The raw `.kev` is not committed; it is regenerated by the codelab. The summary records the
SHA-256 of every input text file.
