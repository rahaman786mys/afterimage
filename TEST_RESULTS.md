# TEST_RESULTS

Host results were produced on 2026-12-13; QNX QEMU/kernel evidence and the corrected video were produced on 2026-12-14/15. Commands are reproducible from the repository root unless noted.

## Native C engine

```text
cmake -S native -B native/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build native/build
npm run native:test
```

Result: **PASS** — `afterimage-core: all tests passed` (6 tests).

Coverage:

- default configuration
- config parsing/validation (including backend/target rules)
- SPSC capacity/full/empty
- hand-calculated summary (median, p95, slack, failure run)
- portable sync: late job, skipped releases, stall reached
- portable queued: 0 late, drops > 0, bounded depth

## Native portable run

```text
afterimage-run --mode sync   --pair-id demo01 --out sync.ndjson
afterimage-run --mode queued --pair-id demo01 --out queued.ndjson
```

Result:

```text
sync:   400 jobs · 1 late · 8 skipped · median 3.02 ms · worst slack −75.02 ms
queued: 400 jobs · 0 late · 0 skipped · 4 drops · max depth 4 · median 2.05 ms · worst slack 5.95 ms
```

## Web typecheck

```text
npm run typecheck
```

Result: **PASS** (TypeScript strict, no errors).

## Web unit tests

```text
npm test
```

Result: **PASS** — 29 tests across `analysis.test.ts` (9), `checks.test.ts` (3), `policy.test.ts` (4), `simulation.test.ts` (4), `incident.test.ts` (2), `qnx-trace.test.ts` (3) and `kernel-evidence.test.ts` (4).

Coverage: parser, schema rejection, duplicate IDs, hand-calculated metrics, bundled pair, skipped denominator, 400 equal stroke segments, CSV formula protection, independent checks, policy pass/fail/inconclusive, browser-model equivalence to native sync/queued/timeout/pressure fixtures, incident classification, and parsing/checking the real QNX QEMU trace pair.

## Production build

```text
npm run build
```

Result: **PASS** — 1604 modules transformed; JS 376.78 kB (gzip 109.53 kB); CSS 47.44 kB (gzip 11.27 kB). The production bundle includes `afterimage-demo.mp4` with the same SHA-256 as `web/public/afterimage-demo.mp4`.

## Browser tests

```text
npm run e2e
```

Result: **PASS** — 15 tests (13 functional + 2 accessibility).

- homepage paired evidence and provenance
- Studio late job + skipped count
- Experiment Lab command generation
- paired NDJSON import
- all viewports avoid horizontal overflow
- deep-link pair/view/job restore
- hash navigation without reload
- wordmark and Documentation links leave the Studio correctly
- guided tour
- independent trace checks
- interactive failure lab changes outcomes
- policy builder uses the CLI evaluator
- mobile 390 homepage + Studio no overflow
- axe serious/critical scan on homepage and Studio

## QNX 8.0 QEMU validation

Toolchain: QNX SDP **8.0.6** (GA8.0.6), `qcc` **12.2.0**, target `gcc_ntox86_64`, Windows 11 host.  
Target: QNX 8.0 x86_64 under QEMU 11.1.0 (2 vCPU, 1 GiB RAM, TCG).  
Build: `native/build-qnx-windows.cmd` with `-D_QNX_SOURCE`.  
Evidence: `evidence/qnx/` — raw traces, QNX ELF header, build log, QEMU serial log, hashes.

| Run | Source | Late | Skipped | Drops | Median | P95 | Worst slack |
|---|---|---:|---:|---:|---:|---:|---:|
| `qemu-sync.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 4.77 ms | 5.59 ms | −77.89 ms |
| `qemu-queued.ndjson` | `QNX_QEMU` | 0 | 0 | 4 | 3.86 ms | 4.69 ms | 2.49 ms |
| `qemu-sync-trace.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 4.45 ms | 5.37 ms | −76.43 ms |
| `qnx-pressure-sync.ndjson` | `QNX_QEMU` | 1 | 8 | 0 | 5.07 ms | 6.07 ms | −76.54 ms |
| `qnx-pressure-queued.ndjson` | `QNX_QEMU` | 0 | 0 | 6 | 3.42 ms | 4.54 ms | 1.37 ms |

The first two runs are the untraced same-boot control pair. The third is the separate kernel-traced replication used by the Studio for kernel-state evidence. The last two are a second QNX QEMU pressure workload with queue capacity 2 and NDJSON-only evidence.

Commands:

```text
npm run analyze -- evidence/qnx/qemu-sync.ndjson evidence/qnx/qemu-queued.ndjson
npm run verify:trace -- --input evidence/qnx/qemu-queued.ndjson --policy policies/strict-qnx.json
```

Both pass: `analyze` reports `QNX_QEMU (qnx-native)`; the strict-QNX policy exits 0; `runChecks` passes deadline arithmetic, queue bound, drop consistency, service order, controlled delay, pair configuration and kernel provenance. This is QEMU execution, not hardware; QEMU/TCG timing is virtualized.

## Analysis CLI

```text
npm run analyze -- fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
```

Result: **PASS** — 0.26% sync executed lateness (1/392), 2.25% scheduled affected (9/400), 8 skipped; queued 0 late, 4/400 preview drop rate (1.00%), median 2.05 ms.

## Timing regression CLI

```text
npm run verify:trace -- --input fixtures/synthetic/queued.ndjson --policy policies/realtime.json
npm run verify:trace -- --input fixtures/synthetic/sync.ndjson   --policy policies/realtime.json
npm run verify:trace -- --input fixtures/synthetic/queued.ndjson --policy policies/strict-qnx.json
```

Result: exit **0** (PASS), exit **1** (FAIL), exit **2** (INCONCLUSIVE). A QNX-only policy cannot pass against a synthetic trace.

## Large-trace validation

| Jobs | Native generation (pair) | Queued trace | CLI analysis | Browser import | Result |
|---:|---:|---:|---:|---:|---|
| 10,000 | 75.5 ms | 5.4 MB | 692 ms | 384 ms | pass |
| 50,000 | 289.8 ms | 27.5 MB | 774 ms | 716 ms | pass |
| 200,000 | 1.12 s | 111.4 MB | 1.34 s | 2.06 s | pass |

The 200,000-job browser import used two 111–120 MB traces, under the 128 MB per-file cap and the 1,000,000-line parser cap. Searching for job 199,999 returned one row; selecting it opened `JOB 199999`. The stroke rendered 2,400 visible segments total (1,200 per architecture), with no horizontal overflow.

## Simulation equivalence

Browser `simulate()` is compared exactly against the native portable fixtures for sync, queued, timeout and queue pressure. Job IDs, planned release, finish, status, IPC start/return, preview completion, queue status and service timestamps are compared.

## Video

- `afterimage-demo.mp4`: 164.7 s (2:45), 1920×1080, 25 fps, H.264/AAC.
- Size: 6,009,040 bytes; SHA-256 `13B364C59F029FC96EF89045CDD0F770D5934510E3A8F297B3E1744523D89F9E`.
- Screen-recorded Studio plus QNX 8.0 QEMU evidence; narration; synthetic and QNX provenance labelled separately.
- Audio: mean −22.9 dB, max −1.9 dB (ffmpeg volumedetect).
- Frames checked at 20 s, 60 s, 100 s, 125 s and 140 s.

## Visual inspection

- Current Studio screenshots regenerated at 1440 (overview, experiment, explorer, timeline, comparison, evidence, checks, policy, tour, lab).
- Homepage, Studio and codelab inspected at 1440; responsive evidence at 1024, 768 and 390.
- Presentation slides 1–6 rendered and inspected after the final screenshot update.
- No horizontal overflow observed at 320, 390, 768, 1024, 1366 or 1920.

## Public state

- Public `main`: submitted baseline `318ba87`; verified code commit `9ef2c5b`.
- CI and Pages: **green**.
- Public site, Studio, guided tour, Policy Builder, Interactive Failure Lab, `qnxqemu01` fixture and deployed video were verified live.
- Live QNX checks: provenance `QNX · QEMU`, all seven independent checks PASS, queued strict-QNX policy PASS, zero console errors.
- Public video SHA-256 matches local: `13B364C59F029FC96EF89045CDD0F770D5934510E3A8F297B3E1744523D89F9E`.
- Public YouTube demo: https://youtu.be/xiMubXj2ttg (2:45).
- A clean clone of verified code `9ef2c5b` passed `npm ci`, native 6/6, 29/29 unit tests, typecheck, production build, 15/15 Playwright tests, evidence hashes and strict-QNX policy; the built video hash matched.
- YouTube is public; the Devpost submission is live (owner monitoring).

## Not run

- QNX hardware execution and BSP-specific timing.
- QNX hardware timer-resolution or scheduling verification.
- Firefox/WebKit browser matrix.
