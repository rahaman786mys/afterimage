# BENCHMARKS

All numbers below were measured on this development host on 2026-12-13. They describe the **portable simulator and web build**, not QNX. No QNX timing is claimed.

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
| JavaScript | 341,459 B |
| CSS | 43,100 B |
| Total `web/dist` (includes fonts, fixtures, source maps) | ~3.3 MB |

## Native C tests

`afterimage-tests`: 6 tests (defaults, config validation, SPSC capacity, hand-calculated summary, sync miss/skips, queued drops). All pass on the host build.

## Not measured

- QNX scheduling latency, timer resolution, IPC latency, cache/SMP effects.
- Native capture overhead on a QNX target.
- Long-running trace throughput.
- Browser frame profiling.

The native engine writes `capture_stats` with wall time and event count; once a QNX run exists, those fields are the starting point for a target benchmark. Do not extrapolate the host numbers to QNX.
