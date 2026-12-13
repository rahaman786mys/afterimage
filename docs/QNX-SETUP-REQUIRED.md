# QNX 8.0 verification and setup

## Current status on this host

- **QNX SDP 8.0.6** installed at `C:\Users\rhmna\qnx800`
- `qcc` **12.2.0**, target `gcc_ntox86_64`
- QNX 8.0 x86_64 executed under **QEMU 11.1.0** (2 vCPU, 1 GiB, TCG)
- Raw `QNX_QEMU` traces, ELF header, build log, serial log and hashes: [`evidence/qnx/`](../evidence/qnx/)
- QNX hardware target: **not tested**

This is real QNX execution, not a relabelled synthetic trace. It is QEMU/TCG, so it is not a hardware timing claim.

## Build on Windows

With the QNX SDP environment available:

```bat
native\build-qnx-windows.cmd
```

The script calls `%QNX_BASE%\qnxsdp-env.bat` (default `%USERPROFILE%\qnx800`) and runs:

```text
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include ^
  native/src/main.c native/src/config.c native/src/portable.c ^
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c ^
  -o afterimage-run-qnx
```

`-D_QNX_SOURCE` is required for `CLOCK_MONOTONIC` in QNX libc. The checked-in ELF is `evidence/qnx/afterimage-run-qnx-x86_64`.

On a QNX or Linux host, use `sh native/build-qnx.sh x86_64` instead.

## Build a QEMU image

From a QNX SDP environment with QEMU on `PATH`:

```bash
mkdir qnx-target
cd qnx-target
mkqnximage --clean --type=qemu --arch=x86_64 --noprompt
```

The image used for the evidence copied `afterimage-run-qnx` to `/usr/bin/afterimage-run` and ran the sync/queued pair from `post_startup.sh`. Boot with:

```text
qemu-system-x86_64 -m 1G -smp 2 -cpu max -display none ^
  -serial file:qemu-serial.log -monitor none ^
  -kernel output/ifs.bin ^
  -drive file=output/disk-qemu.vmdk,if=ide,id=drv0 ^
  -no-reboot
```

Run the pair inside the target:

```bash
./afterimage-run --mode sync --backend qnx --target qemu \
  --pair-id qnxqemu01 --period-us 10000 --deadline-us 8000 \
  --jobs 400 --stall-job 160 --stall-ms 80 --timeout-ms 250 \
  --queue-capacity 4 --work-us 2000 --service-us 1000 --handoff-us 50 \
  --out /data/sync.ndjson

./afterimage-run --mode queued --backend qnx --target qemu \
  --pair-id qnxqemu01 --period-us 10000 --deadline-us 8000 \
  --jobs 400 --stall-job 160 --stall-ms 80 --timeout-ms 250 \
  --queue-capacity 4 --work-us 2000 --service-us 1000 --handoff-us 50 \
  --out /data/queued.ndjson
```

For physical hardware use `--target hardware`. If the target is not declared, the trace is labelled `QNX_UNKNOWN`, never QEMU or hardware.

## Fresh host

1. Create a myQNX account and accept the **QNX Everywhere non-commercial license**.
2. Deploy the license to your own account in **myQNX License Manager**.
3. Download **QNX Software Center** for Windows or Linux and install it.
4. Install **QNX SDP 8.0.6** (or the current 8.0.x baseline).
5. Source the environment:
   ```bash
   source /path/to/qnx800/qnxsdp-env.sh
   ```
   or on Windows: `C:\Users\<you>\qnx800\qnxsdp-env.bat`.
6. Verify:
   ```bash
   qcc -V
   echo $QNX_TARGET
   echo $QNX_HOST
   ```
7. Build with `native/build-qnx-windows.cmd` or `sh native/build-qnx.sh x86_64`.

Do not redistribute SDK files, license keys or license files.

## Evidence levels

1. SOURCE IMPLEMENTED
2. SOURCE REVIEWED
3. QNX CROSS-COMPILED
4. QNX QEMU EXECUTED
5. QNX HARDWARE EXECUTED

Current level: **4 — QNX QEMU EXECUTED**. Cross-compilation is not runtime verification; QEMU execution is not a hardware timing guarantee.
