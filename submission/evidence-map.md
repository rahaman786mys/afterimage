# Evidence map

The judging requirement asks for identifiable QNX evidence. This map separates what is implemented from what is verified.

## QNX-specific source

| Evidence | File / function | Why it matters |
|---|---|---|
| Native message channel | `native/qnx/qnx_engine.c` — `service_thread()`, `ChannelCreate(0)` | A real QNX channel/connection, not a POSIX pipe renamed. |
| Synchronous receive/reply | `service_thread()` — `MsgReceive`, `MsgReply` | Implements the service side of Send/Receive/Reply. |
| Bounded client wait | `timed_send()` — `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND \| _NTO_TIMEOUT_REPLY, …)`, `MsgSend` | Covers both `STATE_SEND` and `STATE_REPLY`; returns `ETIMEDOUT`. |
| Actual scheduling | `sync_worker()`, `queued_worker()` — `SchedGet` | Records policy/priority obtained, not only requested. |
| Bounded decoupling | `native/src/spsc.c`, `sender_thread()` | Fixed-capacity SPSC ring; drops and depth measured. |
| Absolute releases | `sync_worker()` / `queued_worker()` — `origin + i × period` | Avoids drift; explicit skip policy. |
| Provenance | `native/src/telemetry.c` — `source` in run header | `SYNTHETIC`, `PORTABLE_HOST`, `QNX_QEMU`, `QNX_HARDWARE`, `QNX_UNKNOWN` are separate. |

## Build / configuration

- `native/CMakeLists.txt` (host build; selects `qnx/qnx_engine.c` when `QNX` is true).
- `docs/BUILD.md` and `docs/QNX_INTEGRATION.md` include the exact `qcc` command and target modes.
- No proprietary QNX SDK binaries or headers are redistributed.

## Demonstration

- Studio walkthrough with the synthetic fixture (clearly labelled).
- Native command output from the portable engine (clearly labelled).
- QNX source + raw QNX QEMU evidence walkthrough in the repository.
- No fabricated QNX terminal footage; QNX timing numbers are recorded in `evidence/qnx/`.

## Verification status

| Item | Status |
|---|---|
| Host native portable build | Verified |
| C tests | Verified |
| React/TypeScript build | Verified |
| Browser tests | Verified |
| QNX compile | **Verified** — QNX SDP 8.0.6, `qcc` 12.2.0, `gcc_ntox86_64` |
| QNX target run | **Verified** — QNX 8.0 x86_64 under QEMU 11.1.0; hardware not tested |
| QNX performance numbers | Recorded `QNX_QEMU`: untraced 4.77/3.86 ms; kernel-traced sync 4.45 ms; pressure 5.07/3.42 ms; no hardware claim |

## Links

- Repository: https://github.com/rahaman786mys/afterimage
- QNX docs used: https://www.qnx.com/developers/docs/8.0/
- `TimerTimeout`: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/t/timertimeout.html
- `MsgSend`: https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html
