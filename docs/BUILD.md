# BUILD

## Host requirements

- Node.js 20+ (tested with 24.19)
- npm 10+ (tested with 11.17)
- CMake 3.20+ (tested with 4.4.4), Ninja and a C11 compiler for the native engine (tested with MinGW gcc 16.2)
- No QNX SDK is required for the synthetic demo.

## Web

```bash
npm install
npm run dev        # Vite at http://localhost:5173
npm run typecheck
npm test
npm run build      # web/dist
npm run preview
```

The build uses relative asset paths (`base: './'`) so `web/dist` can be served from a static host or subdirectory.

## Native portable engine

```bash
cmake -S native -B native/build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build native/build
./native/build/afterimage-run --help
./native/build/afterimage-tests
```

On Windows with MinGW, the binary is statically linked to avoid missing runtime DLLs.

## Native QNX engine

On a QNX 8.0 host (`--backend auto` selects native there; explicit `--backend qnx --target qemu|hardware` is recommended for evidence):

```bash
source /path/to/qnx800/qnxsdp-env.sh
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include \
  native/src/main.c native/src/config.c native/src/portable.c \
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c \
  -o afterimage-run
```

For aarch64 use `-Vgcc_ntoaarch64le`. For QEMU, copy the binary into the image and run it from the target shell.

Or use the checked-in script:

```bash
sh native/build-qnx.sh x86_64
```

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Studio + website |
| `npm run build` | production static build |
| `npm test` | analysis, parser, policy, simulation, incident tests |
| `npm run e2e` | Chromium functional + accessibility tests |
| `npm run native:build` | CMake native build |
| `npm run native:test` | C tests |
| `npm run analyze -- sync.ndjson queued.ndjson` | CLI summary using the same TS analysis |
| `npm run verify:trace -- --input trace.ndjson --policy policies/realtime.json` | timing-policy verdict |

## Media

With the dev server running on port 5173:

```bash
node media/capture-final.mjs      # current screenshots at 1440/1024/768/390
node media/record-tour.mjs        # raw 164.7 s screen tour in media/tour/
node scripts/render-presentation.mjs  # deck PNGs + PDF
```

The final video is already checked in. Regenerating narration uses `media/cues.json` with `media/tts-edge.py` (edge-tts) or `media/tts.py` (Kokoro); the screen-recording and encode steps are manual and not automated.

QNX evidence is built and run separately; see `native/build-qnx-windows.cmd` and [`docs/QNX-SETUP-REQUIRED.md`](QNX-SETUP-REQUIRED.md).

## Troubleshooting

- **`qcc: command not found`** — source the QNX SDP 8.0 environment; see [`QNX-SETUP-REQUIRED.md`](QNX-SETUP-REQUIRED.md).
- **Other failures** — see [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md).
- **`vite: command not found`** — run `npm install` at the repository root (workspaces hoist Vite).
- **MinGW executable fails with STATUS_ENTRYPOINT_NOT_FOUND** — rebuild with `-static`; the CMake target already does this.
- **Fixture fetch 404** — ensure `web/public/fixtures/*.ndjson` exists; `npm run build` copies them to `web/dist/fixtures`.
- **Port already in use** — Vite is configured with `strictPort: true`; stop the old server or change the port.
