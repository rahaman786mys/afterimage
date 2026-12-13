# AFTERIMAGE

**See the deadline you missed.**

AFTERIMAGE is an interactive real-time engineering observatory for QNX 8.0. It runs a controlled paired experiment between a synchronous preview dependency and a bounded decoupled handoff, records what actually happened, and renders every missed deadline as a real gap in a continuous drawing.

**Live site:** https://rahaman786mys.github.io/afterimage/  
**Studio:** https://rahaman786mys.github.io/afterimage/#/studio  
**Guided tour:** https://rahaman786mys.github.io/afterimage/#/studio?tour=1  
**Demo video:** https://youtu.be/BjAB0ckYWlw

![AFTERIMAGE Studio](assets/screenshots/studio-overview-1440.png)

> **Evidence status: QNX 8.0 QEMU VERIFIED — HARDWARE PENDING.** The native engine was cross-compiled with QNX SDP 8.0.6 and executed on QNX 8.0 x86_64 under QEMU. The raw `QNX_QEMU` traces and build evidence are in [`evidence/qnx/`](evidence/qnx/). The bundled default fixtures remain deterministic `SYNTHETIC` traces; QEMU timing is virtualized and is not a hardware performance claim.

## The problem

A periodic worker calls an optional preview service. Most of the time it answers in 1 ms. Then the service stalls for 80 ms. The worker is blocked in `MsgSend`; its next absolute releases arrive while it cannot run. Logs show a late job. A timeline shows a long bar. Neither shows the *shape* of the failure: one missed deadline and eight skipped releases, followed by recovery.

AFTERIMAGE makes that shape visible.

## The experiment

Both architectures run the same workload, deadline, stall trigger and seed.

- **A — Synchronous dependency:** the worker calls the preview service and blocks until reply or timeout.
- **B — Bounded decoupling:** the worker performs a bounded handoff to a fixed-capacity queue; a sender thread performs the IPC.

The queued architecture may protect the worker deadline, but it can drop previews or increase preview age. Those costs are measured and displayed. AFTERIMAGE does not declare a universal winner.

Bundled result (`demo01`, 400 jobs, 10 ms period, 8 ms deadline, 80 ms stall at job 160):

| | Synchronous | Queued |
|---|---:|---:|
| Late jobs | **1** | **0** |
| Skipped releases | **8** | **0** |
| Preview drops | 0 | **4** |
| Max queue depth | 0 | **4** |
| Executed lateness | 1 / 392 (0.26%) | 0 / 400 (0%) |
| Scheduled affected | 9 / 400 (2.25%) | 0 / 400 (0%) |
| Preview drop rate | — | 4 / 400 (1%) |
| Median response | 3.02 ms | 2.05 ms |

These numbers are synthetic. They demonstrate the product; they are not a QNX benchmark.

### QNX 8.0 QEMU result

The native engine was also built with QNX SDP 8.0.6 (`qcc` 12.2.0, `gcc_ntox86_64`) and executed on QNX 8.0 under QEMU 11.1.0. The same paired workload produced:

| QNX_QEMU run | Synchronous | Queued |
|---|---:|---:|
| Late jobs | **1** | **0** |
| Skipped releases | **8** | **0** |
| Preview drops | 0 | **4** |
| Median response | 4.77 ms | 3.86 ms |
| P95 response | 5.59 ms | 4.69 ms |
| Worst slack | −77.89 ms | 2.49 ms |

These are real QNX execution records (`"source": "QNX_QEMU"`), not relabelled synthetic traces. QEMU/TCG timing is virtualized; hardware timing is still unverified. See [`evidence/qnx/`](evidence/qnx/).

## Signature experience

One original continuous stroke is sampled into 400 equal segments, one per scheduled job.

- on time → normal cyan segment
- missed deadline → missing segment + coral deadline marker
- skipped release → separate amber dash pattern
- missing telemetry → neutral unknown mark

Two synchronized copies (sync and queued) share selection. Clicking any gap opens the paired job, timeline, IPC window, queue outcome and raw record.

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # static production build in web/dist
npm test             # analysis tests (vitest)
```

The bundled fixtures are served from `web/public/fixtures/`; no backend or network is required after load.

## Native engine

```bash
cmake -S native -B native/build -G Ninja
cmake --build native/build
./native/build/afterimage-run --mode sync --pair-id demo01 --stall-ms 80 --out sync.ndjson
./native/build/afterimage-run --mode queued --pair-id demo01 --stall-ms 80 --out queued.ndjson
```

The portable backend is a deterministic discrete-event model. It produces the same NDJSON contract as the QNX path.

### QNX 8.0

On a QNX 8.0 host with the SDP environment sourced:

```bash
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include \
  native/src/main.c native/src/config.c native/src/portable.c \
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c \
  -o afterimage-run
```

The native engine has been cross-compiled with QNX SDP 8.0.6 and executed on QNX 8.0 x86_64 under QEMU. Raw `QNX_QEMU` traces, the QNX ELF header and the build log are in [`evidence/qnx/`](evidence/qnx/); the `qnxqemu01` pair is also selectable in the Studio.

The native engine uses `ChannelCreate`, `ConnectAttach`, `MsgReceive`, `MsgReply`, `MsgSend`, and `TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, …)`. See [`docs/QNX_INTEGRATION.md`](docs/QNX_INTEGRATION.md) for the full evidence map and timeout semantics. For a new host, see [`docs/QNX-SETUP-REQUIRED.md`](docs/QNX-SETUP-REQUIRED.md); common failures are covered in [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md).

## Understand the results

All timestamps are integer nanoseconds relative to the first planned release.

- response = finish − planned release
- slack = planned release + deadline − finish
- missed = slack < 0; equality is on time
- executed lateness = late / executed jobs (skipped and unknown excluded)
- scheduled affected = (late + skipped) / scheduled jobs
- preview drop rate = dropped previews / scheduled preview requests
- percentiles = nearest rank `ceil(p × n)`, 1-based

Read [`docs/EVENT_SCHEMA.md`](docs/EVENT_SCHEMA.md) and [`docs/METHOD.md`](docs/METHOD.md).

## Interactive Failure Lab

Open Studio → Experiment. Change period, deadline, workload, stall, queue capacity, handoff cost and timeout, then run the deterministic browser simulation. The model is differentially tested against the portable C fixtures. It is labelled `SYNTHETIC`, capped at 20,000 jobs for browser responsiveness, and can export both traces or open them directly in the Studio.

For larger traces, each imported file may be up to 128 MB and the parser accepts up to 1,000,000 lines. The event table renders at most 500 rows at once; search and filters still address the full trace.

## Timing regression

Use the non-interactive policy checker in CI:

```bash
npm run verify:trace -- \
  --input fixtures/synthetic/queued.ndjson \
  --policy policies/realtime.json
```

Exit `0` = pass, `1` = policy violation, `2` = invalid/inconclusive evidence. See [`docs/REGRESSION.md`](docs/REGRESSION.md) for the policy schema and example output.

## Import

Studio → Experiment → *Import a captured pair*. Select one sync and one queued NDJSON with the same pair id. The importer rejects wrong schemas, duplicate jobs, negative timestamps and mismatched pairs. It preserves the declared provenance and never upgrades synthetic data to QNX.

## Project structure

```
native/        C11 engine, portable simulator, QNX path, C tests
web/           React 19 + TypeScript Studio and website
schema/        versioned NDJSON contract
fixtures/      labelled synthetic example traces
tools/         analysis CLI + timing-policy checker
docs/          research, method, QNX integration, codelab, regression, limits
presentation/  16:9 deck (HTML/PDF)
submission/    Devpost copy, evidence map, checklist
```

## Testing

```bash
npm test                 # 25 analysis/policy/simulation/incident/QNX-evidence tests
npm run typecheck
npm run build
npm run native:test      # 6 C tests (if CMake build exists)
npm run e2e              # 15 Chromium/accessibility tests
```

See [`TEST_RESULTS.md`](TEST_RESULTS.md) for the actual run log.

## Benchmarks

The native engine reports per-run timing in `capture_stats`; the portable host benchmark measures the model, not QNX. The QNX QEMU run is recorded in [`evidence/qnx/`](evidence/qnx/) and is virtualized. No QNX hardware timing is claimed. See [`docs/BENCHMARKS.md`](docs/BENCHMARKS.md).

## Known limitations

- QNX 8.0 x86_64 was verified under QEMU; hardware targets and BSP-specific timing remain unverified.
- The portable simulator is a model, not the kernel.
- QEMU/TCG timing includes emulation and is not a hardware benchmark.
- Results depend on workload, deadline, service behavior, queue capacity and drop policy.
- The digital evidence is trace-based; it does not prove schedulability for all executions.

Full list: [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Keep measurement claims tied to records; never relabel synthetic data.

## License

Apache-2.0. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).

QNX is a trademark of BlackBerry Limited. AFTERIMAGE is not affiliated with or endorsed by BlackBerry.
