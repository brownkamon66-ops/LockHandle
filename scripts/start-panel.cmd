@echo off
setlocal EnableExtensions
cd /d "%~dp0.."

set "PANEL_URL=http://127.0.0.1:3000"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$m = New-Object System.Threading.Mutex($false, 'LockHandlePanel'); if (-not $m.WaitOne(0)) { Write-Host 'Another LockHandle window is already open. Close it first.'; exit 2 }"
if errorlevel 2 exit /b 1

call "%~dp0kill-port.cmd" 3000
ping 127.0.0.1 -n 2 >nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { (Invoke-WebRequest -Uri 'http://127.0.0.1:3000' -UseBasicParsing -TimeoutSec 2).StatusCode | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  echo LockHandle is already running at http://127.0.0.1:3000
  exit /b 0
)

echo Building LockHandle...
call npm.cmd run build
if errorlevel 1 (
  echo Build failed.
  exit /b 1
)

echo.
echo ========================================
echo   LockHandle running at http://127.0.0.1:3000
echo   Leave this window open.
echo   Close this window to stop LockHandle.
echo ========================================
echo.

:loop
call "%~dp0kill-port.cmd" 3000
ping 127.0.0.1 -n 2 >nul
call npm.cmd run start:local
echo.
echo Panel stopped. Restarting in 5 seconds...
ping 127.0.0.1 -n 6 >nul
goto loop
