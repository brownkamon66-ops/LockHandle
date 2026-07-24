$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host "Building LockHandle..."
npm run build

Write-Host ""
Write-Host "========================================"
Write-Host "  LockHandle running at http://127.0.0.1:3000"
Write-Host "  Leave this window open."
Write-Host "  Close this window to stop LockHandle."
Write-Host "========================================"
Write-Host ""

while ($true) {
  try {
    npm run start:local
  }
  catch {
    Write-Host "LockHandle stopped. Restarting in 3 seconds..."
    Start-Sleep -Seconds 3
    continue
  }

  Write-Host "LockHandle stopped. Restarting in 3 seconds..."
  Start-Sleep -Seconds 3
}
