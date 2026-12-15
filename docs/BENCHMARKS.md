# BENCHMARKS

All numbers below were measured on this development host on 2026-12-13. They describe the **portable simulator and web build**, not QNX hardware. A separate QNX 8.0 QEMU run is included below; it is virtualized and is not a hardware benchmark. No QNX hardware timing is claimed.

## Host

- Windows 11 Pro, build 26300
- Intel Core i7-12700, 12 cores / 20 logical processors
- 15.7 GB RAM
- MinGW-W64 gcc 16.2, CMake 4.4.4, Ninja 1.13.2
- Node.js 24.19, npm 11.17

## Portable engine: process-level run

Command:

```bash
./afterimage-run --mode sync --pair-id bench --stall-ms 80 --out bench.ndjson
```

Method: 30 sequential runs, each measured with PowerShell `Measure-Command`, including process startup, allocation, simulation and NDJSON write. Output: 794 records, 219,590 bytes.

| Metric | Value |
|---|---:|
| Mean wall time | 6.897 ms |
| Minimum | 6.419 ms |
| Maximum | 11.978 ms |
| Records | 794 |
| Output | 219.6 KB |

This is not a per-event QNX overhead measurement. Process startup dominates; the simulator itself is small.

## Large-trace validation

Measured on the host with the portable engine and the current parser. Browser import includes file read, parse, metrics and initial render in the Studio.

| Jobs | Native generation (pair) | Queued trace size | CLI analysis | Browser import | Visible segments |
|---:|---:|---:|---:|---:|---:|
| 10,000 | 75.5 ms | 5.4 MB | 692 ms | 384 ms | 2,400 |
| 50,000 | 289.8 ms | 27.5 MB | 774 ms | 716 ms | 2,400 |
| 200,000 | 1.12 s | 111.4 MB | 1.34 s | 2.06 s | 2,400 |

Native generation is wall time for both the sync and queued traces on this host. CLI analysis includes `tsx` startup. Browser import includes file read, parse, metrics and initial render in the Studio. The 200,000-job browser import used two 111–120 MB traces under the 128 MB per-file cap; 2,400 visible segments are the 1,200-per-architecture downsampling. Search for job 199,999 and table selection were verified. The parser cap is 1,000,000 lines.

## QNX 8.0 QEMU run

Native engine cross-compiled with QNX SDP 8.0.6 (`qcc` 12.2.0, `gcc_ntox86_64`) and executed on QNX 8.0 x86_64 under QEMU 11.1.0 (2 vCPU, 1 GiB RAM, TCG).

| Trace | Late | Skipped | Drops | Median | P95 | P99 | Worst slack |
|---|---:|---:|---:|---:|---:|---:|---:|
| `evidence/qnx/qemu-sync.ndjson` | 1 | 8 | 0 | 4.77 ms | 5.59 ms | 5.84 ms | −77.89 ms |
| `evidence/qnx/qemu-queued.ndjson` | 0 | 0 | 4 | 3.86 ms | 4.69 ms | 4.96 ms | 2.49 ms |
| `evidence/qnx/qemu-sync-trace.ndjson` | 1 | 8 | 0 | 4.45 ms | 5.37 ms | 5.67 ms | −76.43 ms |
| `evidence/qnx/qnx-pressure-sync.ndjson` | 1 | 8 | 0 | 5.07 ms | 6.07 ms | 6.32 ms | −76.54 ms |
| `evidence/qnx/qnx-pressure-queued.ndjson` | 0 | 0 | 6 | 3.42 ms | 4.54 ms | 4.91 ms | 1.37 ms |

This is real QNX execution (`"source": "QNX_QEMU"`), but QEMU/TCG timing includes emulation. It is not a hardware performance claim. `qemu-sync.ndjson` and `qemu-queued.ndjson` are the untraced same-boot control pair; `qemu-sync-trace.ndjson` is the separate kernel-traced replication used by the Studio so kernel thread states are available. `qnx-pressure-*` is a second QNX QEMU workload with queue capacity 2 and NDJSON-only evidence. Raw traces, the ELF header, build log and serial capture are in `evidence/qnx/`.

## Analysis CLI

Command:

```bash
npx tsx tools/analyze.ts fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
```

Method: 10 sequential runs, including `tsx` startup, file read, parse, both metric computations and printing.

| Metric | Value |
|---|---:|
| Mean wall time | 551.0 ms |
| Minimum | 520.2 ms |
| Maximum | 611.0 ms |
| Files | 2 × 400 jobs |

The browser reuses the same analysis module without process startup.

## Web build

`npm run build` with Vite 6.4.6:

| Asset | Size |
|---|---:|
| JavaScript | 376,780 B |
| CSS | 47,440 B |
| Total `web/dist` (includes video, fonts, fixtures, source maps) | 10.03 MB |

## Native C tests

`afterimage-tests`: 6 tests (defaults, config validation, SPSC capacity, hand-calculated summary, sync miss/skips, queued drops). All pass on the host build.

## Not measured

- QNX scheduling latency, timer resolution, IPC latency, cache/SMP effects.
- Native capture overhead on a QNX target.
- Long-running trace throughput.
- Browser frame profiling.

The native engine writes `capture_stats` with wall time and event count; the QNX QEMU run exists, so those fields are the starting point for a hardware benchmark. Do not extrapolate the host numbers to QNX hardware.

