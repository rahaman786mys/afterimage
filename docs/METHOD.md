# METHOD

## Experiment contract

A pair is valid when both runs declare the same `pair_id`, `config.jobs`, period, deadline, stall trigger, stall duration and seed. The importer checks the pair id and job count; other configuration differences are visible in the Evidence report and should be treated as a different experiment.

## Definitions

All timestamps are integer nanoseconds relative to the first planned release.

- **response** = finish − planned release
- **start lateness** = actual start − planned release
- **slack** = planned release + relative deadline − finish
- **missed deadline** = slack < 0. Equality is on time.
- **preview age** = preview completion − planned release
- **executed-job lateness** = late / executed jobs. Skipped and unknown records are excluded from this denominator.
- **scheduled affected** = (late + skipped) / scheduled releases. This measures work that was late or never ran.
- **preview drop rate** = dropped preview requests / preview requests. The denominator is requests, not scheduled releases.
- **percentile** = nearest rank: rank = ceil(p × n), 1-based, on sorted finite values.

The Studio recomputes every metric from the imported job records. The CLI (`tools/analyze.ts`) imports the same module. The native summary is a cross-check, not a separate definition.

## Synchronous model

The worker performs bounded work, then `MsgSend`. In the portable model the request reaches the service after a fixed 20 µs transit; the service performs 1 ms of work. A configured request triggers an 80 ms delay before the service work. The worker cannot start a release while blocked. If the reply crosses the IPC timeout, the record is timeout/error.

## Queued model

The worker performs the same work and pushes the job id into a fixed-capacity ring. A sender thread pops and performs the same send/receive/reply. The worker never waits for the reply. A full ring drops the preview; drops are counted. The service still processes accepted requests in order; during the stall the sender is blocked, so the ring fills.

## 1 ms vs nanosecond timestamps

The portable model uses nanosecond integer timestamps but its events are generated at microsecond-scale boundaries (work, transit, service). It does not claim kernel-level timestamp resolution. The native engine uses `CLOCK_MONOTONIC` in nanoseconds.

## Denominators

Do not conflate executed lateness with scheduled affected. A job can be skipped (never executed) or late (executed after its deadline); they describe different failure modes. Preview drops use the request population, while deadline metrics use the released-job population. The Studio, CLI and evidence report use the same `computeMetrics` implementation.

A `PASS` property means "no violation was found in this trace under the stated assumptions". It is not a proof that the system is correct for all executions.

## What the signature drawing encodes

- For the bundled 400-job pair, each of 400 equal arc-length segments maps to one scheduled job index.
- Above 1,200 segments, the browser aggregates consecutive jobs into ranges. A marked range contains at least one real failure; clicking selects the first affected job. The event table and raw records remain unaggregated.
- A late job removes the segment and draws a deadline marker.
- A skipped release uses a dashed amber segment.
- Unknown/error uses a neutral mark.
- No segment is omitted for visual effect; omissions and aggregation both reflect record statuses.

## Reproducibility

The portable simulator is deterministic for a given config and seed. The fixture files are checked in. The native engine uses the same CLI and schema; QNX results depend on the target and are not reproducible from the synthetic fixtures.
