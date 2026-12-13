# TEST_RESULTS

All results below were produced on this host on 2026-12-13 from the final local working tree. Commands are reproducible from the repository root unless noted.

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

Result: **PASS** — 22 tests across `analysis.test.ts` (9), `checks.test.ts` (3), `policy.test.ts` (4), `simulation.test.ts` (4) and `incident.test.ts` (2).

Coverage: parser, schema rejection, duplicate IDs, hand-calculated metrics, bundled pair, skipped denominator, 400 equal stroke segments, CSV formula protection, independent checks, policy pass/fail/inconclusive, browser-model equivalence to native sync/queued/timeout/pressure fixtures, incident classification.

## Production build

```text
npm run build
```

Result: **PASS** — 1604 modules transformed; JS 376.07 kB (gzip 109.30 kB); CSS 47.44 kB (gzip 11.27 kB). The production bundle includes `afterimage-demo.mp4` with the same SHA-256 as `web/public/afterimage-demo.mp4`.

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

- `afterimage-demo.mp4`: 165.000 s (2:45), 1920×1080, 30 fps, H.264/AAC.
- Size: 5,495,058 bytes; SHA-256 `3BEECEF023BCBD34635CBD96D8BDFB743B3534C588FE5EF915BE022E5D0C8CF3`.
- Screen recording of the actual Studio; narration; synthetic data labelled.
- Audio: mean −23.0 dB, max −1.6 dB.
- Frames checked at 20 s, 60 s, 100 s and 140 s.

## Visual inspection

- Current Studio screenshots regenerated at 1440 (overview, experiment, explorer, timeline, comparison, evidence, checks, policy, tour, lab).
- Homepage, Studio and codelab inspected at 1440; responsive evidence at 1024, 768 and 390.
- Presentation slides 1–6 rendered and inspected after the final screenshot update.
- No horizontal overflow observed at 320, 390, 768, 1024, 1366 or 1920.

## Public state

- Public `main`: release candidate at/after `6f85ba6` (functional candidate `ddeaf69` plus docs commits).
- CI and Pages: **green**.
- Public site, Studio, guided tour, Policy Builder, Interactive Failure Lab and deployed video were verified live.
- Public video SHA-256 matches local: `3BEECEF023BCBD34635CBD96D8BDFB743B3534C588FE5EF915BE022E5D0C8CF3`.
- Public YouTube demo: https://youtu.be/sWJ4lVCxaPU (2:45).
- A clean clone of `ddeaf69` passed the full host suite (6 C tests, 22 unit tests, typecheck, build, 15 Playwright tests, CLI and policy checks).
- YouTube and Devpost submission remain owner actions.

## Not run

- QNX compile (`qcc`) — no SDP/qcc.
- QNX target/QEMU execution.
- QNX performance capture.
- QNX timer-resolution or hardware-scheduling verification.
- Firefox/WebKit browser matrix.
