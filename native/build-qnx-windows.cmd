@echo off
rem Build the AFTERIMAGE native QNX 8.0 engine on a Windows host.
rem Source the QNX SDP environment first, or set QNX_BASE.
setlocal
if "%QNX_BASE%"=="" set "QNX_BASE=%USERPROFILE%\qnx800"
if not exist "%QNX_BASE%\qnxsdp-env.bat" (
  echo qnxsdp-env.bat not found under "%QNX_BASE%".
  exit /b 2
)
call "%QNX_BASE%\qnxsdp-env.bat"
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 -I native/include native/src/main.c native/src/config.c native/src/portable.c native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c -o afterimage-run-qnx
exit /b %ERRORLEVEL%
