# TEST_RESULTS

All results below were produced on this host on 2026-12-13. Commands are reproducible from the repository root.

## Native C engine

```text
cmake -S native -B native/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build native/build
afterimage-tests
```

Result: **PASS** — `afterimage-core: all tests passed` (6 tests).

Coverage:

- default configuration
- config parsing/validation
- SPSC capacity/full/empty
- hand-calculated summary (median, p95, slack, failure run)
- portable sync: 1 late, ≥2 skipped, stall reached
- portable queued: 0 late, drops > 0, bounded depth

## Native portable run

```text
afterimage-run --mode sync   --pair-id demo01 --out sync.ndjson
afterimage-run --mode queued --pair-id demo01 --out queued.ndjson
```

Result:

```text
sync:   400 jobs · 1 late · 8 skipped · median 3.02 ms · worst slack −75.02 ms
queued: 400 jobs · 0 late · 0 skipped · 4 drops · max depth 4 · median 2.00 ms
```

## Web typecheck

```text
npx tsc --noEmit
```

Result: **PASS** (strict mode, no errors).

## Web unit tests

```text
npx vitest run
```

Result: **PASS** — 8 tests in `web/tests/analysis.test.ts`.

Coverage: parser, schema rejection, duplicate IDs, hand-calculated metrics, bundled pair, skipped denominator, 400 equal stroke segments, CSV formula protection.

## Production build

```text
npx vite build
```

Result: **PASS** — 1598 modules transformed; JS 343.75 kB (gzip 100.58 kB); CSS 43.33 kB (gzip 10.64 kB).

## Browser tests

```text
npx playwright test
```

Result: **PASS** — 9 tests (7 functional + 2 accessibility).

- homepage paired evidence and provenance
- Studio late job + skipped count
- Experiment Lab command generation
- paired NDJSON import
- deep-link pair/view/job restore
- axe serious/critical accessibility scan
- no horizontal overflow at 320/768/1024/1366/1920
- mobile 390 homepage + Studio no overflow

## Analysis CLI

```text
npx tsx tools/analyze.ts fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
```

Result: **PASS** — 0.26% sync failure, 8 skipped, queued 0 late, 4 drops.

## Visual inspection

- Homepage at 1440, 390, 320: no overflow; hero, problem, architecture, method, start sections inspected.
- Studio overview, explorer, timeline, comparison, experiment, evidence at 1440.
- Docs codelab at 1440.
- Presentation slides 1–6 rendered and inspected.
- Live GitHub Pages homepage and Studio loaded with fixtures (no fetch errors).
- Fixes applied: removed empty feature-grid cell, fixed timeline queued block status, corrected encoding, prevented terminal command overflow, hid compact hover overlay, fixed worst-slack metric.

## Video draft

- `afterimage-demo.mp4`: 165.000 s, 1920×1080, 30 fps, H.264/AAC, ~4.46 MB.
- Audio: mean −23.4 dB, max −1.9 dB.
- Scenes 1–10 rendered from the actual Studio + labelled source/terminal screenshots.
- Narration: Kokoro local TTS; no third-party music.
- Checked frames at 45 s, 65 s, 85 s, 105 s, 145 s, 160 s.

## CI / Pages

- GitHub `ci` run: **success** (host + native jobs).
- GitHub `pages` run: **success**.
- Live URL: https://rahaman786mys.github.io/afterimage/
- Studio URL: https://rahaman786mys.github.io/afterimage/#/studio
- Fixture HTTP 200; video HTTP 200.

## Not run

- QNX compile (`qcc`) — no SDP/qcc.
- QNX target/QEMU execution.
- QNX performance capture.
- Device/browser matrix beyond Chromium/Chrome.
