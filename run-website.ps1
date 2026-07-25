# LockHandle — keep this PowerShell window open while the site runs.
# Stop the site by closing the window or pressing Ctrl+C.

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "Building LockHandle..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) {
  Write-Host "Build failed." -ForegroundColor Red
  exit $LASTEXITCODE
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Magenta
Write-Host "  LockHandle is running" -ForegroundColor Green
Write-Host "  Open: http://127.0.0.1:3000" -ForegroundColor White
Write-Host "  Leave this PowerShell window open." -ForegroundColor Yellow
Write-Host "  Close it (or Ctrl+C) to stop the site." -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Magenta
Write-Host ""

while ($true) {
  npm run start:local
  Write-Host "Site stopped. Restarting in 3 seconds... (Ctrl+C to quit)" -ForegroundColor DarkYellow
  Start-Sleep -Seconds 3
}
