[CmdletBinding()]
param(
  [string]$Prefix = "$env:LOCALAPPDATA\ocx",
  [switch]$Purge
)
$ErrorActionPreference = "Stop"
$BinDir = Join-Path $Prefix "bin"
$Target = Join-Path $BinDir "ocx.exe"
Remove-Item -LiteralPath $Target -Force -ErrorAction SilentlyContinue
if ($Purge) {
  Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA "ocx\data") -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath (Join-Path $env:APPDATA "ocx") -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "Removed OCX data and configuration."
}
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
$parts = @($userPath -split ";" | Where-Object { $_ -and $_ -ne $BinDir })
[Environment]::SetEnvironmentVariable("Path", ($parts -join ";"), "User")
Write-Host "OCX executable removed. User data was left in place unless -Purge was used."
