#!/bin/sh
# Build the AFTERIMAGE native QNX 8.0 engine with qcc.
#
# Usage (from the repository root, on a QNX host with the SDP environment sourced):
#   sh native/build-qnx.sh [x86_64|aarch64le]
#
# This is intentionally a direct qcc invocation: it mirrors docs/BUILD.md and
# keeps the exact source list visible to a reviewer. It has not been run in the
# development environment because QNX SDP/qcc are not installed there.
set -eu

ARCH="${1:-x86_64}"
case "$ARCH" in
  x86_64) QCC_TARGET="gcc_ntox86_64" ;;
  aarch64le) QCC_TARGET="gcc_ntoaarch64le" ;;
  *) echo "usage: $0 [x86_64|aarch64le]" >&2; exit 2 ;;
esac

if ! command -v qcc >/dev/null 2>&1; then
  echo "qcc not found. Source the QNX SDP 8.0 environment first." >&2
  exit 2
fi

exec qcc -V"$QCC_TARGET" -D_QNX_SOURCE -std=c11 -O2 -I native/include \
  native/src/main.c \
  native/src/config.c \
  native/src/portable.c \
  native/src/telemetry.c \
  native/src/spsc.c \
  native/qnx/qnx_engine.c \
  -o afterimage-run
