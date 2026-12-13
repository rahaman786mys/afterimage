# Timing regression checker

`verify:trace` evaluates one NDJSON trace against an explicit policy. It is the non-interactive counterpart to the Studio evidence checks.

## Usage

```bash
npm run verify:trace -- \
  --input fixtures/synthetic/queued.ndjson \
  --policy policies/realtime.json
```

Options:

- `--input <file>` — trace NDJSON.
- `--policy <file>` — JSON policy.
- `--format text|json|markdown` — output format (default `text`).
- `--output <file>` — write the report instead of stdout.
- `--require-source qnx|synthetic` — override the policy's source requirement.

Exit codes:

| Code | Meaning |
|---:|---|
| 0 | Every requested check passed. |
| 1 | The trace is valid, but violates the policy. |
| 2 | Invalid configuration, unsupported/invalid trace, or inconclusive evidence. |

Missing evidence is never treated as zero. A source mismatch is `INCONCLUSIVE`, not `PASS`.

## Policy

```json
{
  "maxLateJobs": 0,
  "maxSkippedReleases": 0,
  "maxPreviewDrops": 5,
  "maxPreviewAgeMs": 100,
  "minSlackMs": 1,
  "maxTimeouts": 0,
  "requireCompleteTrace": true,
  "requireSource": "SYNTHETIC"
}
```

All fields are optional; at least one is required. Unknown fields are rejected.

- `maxLateJobs` — executed jobs whose slack is negative.
- `maxSkippedReleases` — scheduled releases that never ran.
- `maxPreviewDrops` — queued preview requests dropped.
- `maxPreviewAgeMs` — worst preview age.
- `minSlackMs` — minimum slack across measured jobs; negative values are failures.
- `maxTimeouts` — IPC timeout records.
- `requireCompleteTrace` — rejects unknown or unmeasured non-skipped records.
- `requireSource` — `SYNTHETIC` or `QNX`; a mismatch is inconclusive.

## Example results

Bundled queued demo against `policies/realtime.json`:

```text
PASS        Deadline misses                   0  limit 0
PASS        Skipped releases                  0  limit 0
PASS        Preview drops                     4  limit 5
PASS        Worst preview age          83.07 ms  limit 100 ms
PASS        Minimum slack               5.95 ms  limit 1 ms
PASS        IPC timeouts                      0  limit 0
PASS        Trace completeness                0  limit 0
PASS        Source requirement        SYNTHETIC  limit SYNTHETIC

RESULT: PASS
SOURCE: SYNTHETIC
```

Bundled synchronous demo fails deadline and skipped-release checks. That is the intended demonstration, not a broken sample.

## CI example

```yaml
- name: Timing regression
  run: |
    npm run verify:trace -- \
      --input evidence/qnx/qemu/stall-80ms/queued.ndjson \
      --policy policies/realtime.json
```

Only apply a policy to evidence whose source satisfies the policy. Do not use a synthetic trace to claim native regression coverage.

## Reproducibility

The checker imports the same `parseTrace`, `computeMetrics` and `evaluatePolicy` modules as Studio. It is deterministic for a given trace and policy.
