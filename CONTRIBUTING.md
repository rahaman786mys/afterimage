# Contributing

## The one rule

**No claim without a record.** If a number appears in the UI, report or README, it must be computed from a trace record or measured by a benchmark, and its provenance must be visible.

## Provenance

- `SYNTHETIC` — portable simulator. Never present it as QNX.
- `PORTABLE_HOST` — a real host measurement, not QNX.
- `QNX_QEMU` — QNX in QEMU.
- `QNX_HARDWARE` — QNX on hardware.
- `QNX_UNKNOWN` — QNX with an undeclared target; never promoted to QEMU or hardware.

Do not add a code path that silently upgrades a source category.

## Development

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

Native:

```bash
cmake -S native -B native/build -G Ninja
cmake --build native/build
./native/build/afterimage-tests
```

## Changes

- Keep the NDJSON schema backward-compatible or bump its version.
- Add a test for every metric, parser rule or interaction change.
- Keep the measured path free of console output, JSON serialization and disk writes.
- Do not add a cloud backend, authentication or an AI dependency to the core path.
- Update `BUILD_STATE.md`, `TEST_RESULTS.md` and the relevant docs in the same change.

## QNX changes

The QNX path is cross-compiled and was executed under QNX 8.0 QEMU; QNX hardware remains unverified. If you compile or run it on a new target, record:

- QNX version and target (hardware/QEMU)
- toolchain (`qcc -V...`)
- actual scheduling policy/priority observed
- the raw trace and checksum
- any differences from the documented timeout semantics

Do not mark QNX execution as verified without that evidence.
