$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host "Building LockHandle..."
npm run build

Write-Host "Starting LockHandle on http://127.0.0.1:3000 (auto-restart if it stops)..."
while ($true) {
  npm run start:local
  Write-Host "LockHandle stopped. Restarting in 3 seconds..."
  Start-Sleep -Seconds 3
}
