# QNX setup required

The current host does **not** have a QNX 8.0 toolchain, target, or QNX QEMU. The portable host demo and native C tests run; the native QNX path is source-reviewed only.

## Exact blocker

- `QNX_HOST`, `QNX_TARGET`, `QNX_SDP` are unset.
- `qcc` / `q++` are absent from `PATH`.
- No QNX SDP installation is present on this machine.
- No authorized QNX target or QNX virtual machine is configured.
- `D:\BUGGGGYYYYYY\qnx-analyze` is not a QNX SDK.

## What the owner needs to provide

Install the official **QNX Software Development Platform 8.0** under the license terms offered by QNX (for example through QNX Everywhere), or provide an authorized QNX 8.0 target/QEMU environment. Do not redistribute SDK files in this repository.

After installation, source the environment file (the exact path depends on the installation):

```bash
source /path/to/qnx800/qnxsdp-env.sh
```

Verify:

```bash
qcc --version
echo "$QNX_TARGET"
echo "$QNX_HOST"
```

## Build and run

```bash
cd native
sh build-qnx.sh x86_64       # or aarch64le
```

On the target or QNX QEMU:

```bash
./afterimage-run --mode sync --backend qnx --target qemu \
  --pair-id qnx01 --period-us 10000 --deadline-us 8000 --jobs 400 \
  --stall-job 160 --stall-ms 80 --out sync.ndjson

./afterimage-run --mode queued --backend qnx --target qemu \
  --pair-id qnx01 --stall-job 160 --stall-ms 80 \
  --queue-capacity 4 --out queued.ndjson
```

For physical hardware use `--target hardware`. If the target is not declared, the trace is labelled `QNX_UNKNOWN`, not QEMU or hardware.

## Evidence to preserve

- Exact QNX version, `qcc -V...`, target architecture.
- QEMU/physical-machine details and CPU count.
- Build log and binary hash.
- Commands, raw NDJSON, checksums, and repeated runs.
- Working `sched_getscheduler`/`SchedGet` policy and priority as recorded by the engine.

Use these levels independently:

1. SOURCE IMPLEMENTED
2. SOURCE REVIEWED
3. QNX CROSS-COMPILED
4. QNX QEMU EXECUTED
5. QNX HARDWARE EXECUTED

Cross-compilation is not runtime verification. QEMU execution is not a hardware timing guarantee.
