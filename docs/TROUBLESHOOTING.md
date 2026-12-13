# Troubleshooting

## Studio

- **A trace import is rejected** — check the schema is `afterimage.trace/v1`, both files share a `pair_id` and job count, and timestamps are non-negative. The importer rejects duplicate job IDs and service records.
- **A large trace is rejected** — each file is capped at 128 MB in the browser. The parser supports 1,000,000 lines; use `tools/verify-trace.ts` / the CLI for larger captures.
- **The event table says “showing first 500”** — use the job/status search or the failure filters. The table intentionally bounds DOM size; all raw records remain in the trace.
- **The stroke is visibly downsampled** — above 1,200 jobs the drawing aggregates ranges. A marked range contains at least one real failure; click it to inspect the first affected job. The event table remains the raw record.
- **Deep link opens the wrong view** — use `#/studio?pair=demo01&view=explorer&job=160`; `view` must be `overview`, `experiment`, `explorer`, `comparison`, or `evidence`.
- **Tour reappears** — the tour is encoded as `tour=1`; close it or remove that parameter.
- **Clipboard does not work** — some browsers require a secure context (localhost or HTTPS). The command text is still visible.

## Native

- **`qcc` not found** — source the QNX SDP 8.0 environment; see `docs/QNX-SETUP-REQUIRED.md`.
- **`--backend qnx` fails on this host** — expected. Build on QNX or use `--backend portable`; there is no silent fallback.
- **`--target` fails** — `--target` is only valid with a QNX backend. Host auto is portable.
- **`native:test` cannot find the binary** — run `npm run native:build` first.
- **MinGW executable fails to start** — the CMake target links statically; rebuild with the repository CMake files.

## Regression CLI

- Exit `0` = all checks pass.
- Exit `1` = valid evidence violates the policy.
- Exit `2` = invalid policy, invalid trace, or inconclusive evidence.
- If a QNX-only policy is run against a synthetic fixture, the result is `INCONCLUSIVE`, not `PASS`.

## Reporting

- **Print/PDF clips dark content** — use the browser print dialog with background graphics enabled; the print stylesheet switches the evidence report to a light theme.
- **CSV opens with a leading apostrophe** — cells beginning with `= + - @` are prefixed to prevent spreadsheet formula execution.
- **Numbers differ from an old screenshot** — the queued handoff now includes a measured/modeled bounded-handoff cost and the metric denominators are explicit. Regenerate screenshots from the current build.
