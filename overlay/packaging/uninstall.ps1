# OCX uninstaller for Windows. User data is kept unless -Purge is explicitly passed.
[CmdletBinding()]
param(
  [string]$Prefix = "$env:LOCALAPPDATA\ocx",
  [switch]$Purge,
  [switch]$NoModifyPath
)
$ErrorActionPreference = "Stop"
$BinDir = Join-Path $Prefix "bin"
$Target = Join-Path $BinDir "ocx.exe"
Remove-Item -LiteralPath $Target -Force -ErrorAction SilentlyContinue

function Get-OcxRoot([string]$override, [string]$xdg, [string]$fallback) {
  if ($override) { return [IO.Path]::GetFullPath($override) }
  $base = [Environment]::GetEnvironmentVariable($xdg)
  if (-not $base) { $base = $fallback }
  return [IO.Path]::GetFullPath((Join-Path $base "ocx"))
}

function Remove-OcxRoot([string]$path, [string]$homePath) {
  if (-not $path) { return }
  $full = [IO.Path]::GetFullPath($path)
  $homeFull = [IO.Path]::GetFullPath($homePath)
  if ($full.Length -lt 4 -or $full -eq $homeFull -or $full -eq [IO.Path]::GetPathRoot($full)) {
    throw "refusing to remove unsafe OCX data path: $full"
  }
  if (Test-Path -LiteralPath $full) {
    Remove-Item -LiteralPath $full -Recurse -Force
    Write-Host "Removed $full"
  }
}

if ($Purge) {
  $homeDir = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
  $data = Get-OcxRoot $env:OCX_DATA_DIR "XDG_DATA_HOME" (Join-Path $homeDir ".local\share")
  $config = Get-OcxRoot $env:OCX_CONFIG_DIR "XDG_CONFIG_HOME" (Join-Path $homeDir ".config")
  $state = Get-OcxRoot $env:OCX_STATE_DIR "XDG_STATE_HOME" (Join-Path $homeDir ".local\state")
  $cache = Get-OcxRoot $env:OCX_CACHE_DIR "XDG_CACHE_HOME" (Join-Path $homeDir ".cache")
  Remove-OcxRoot $data $homeDir
  Remove-OcxRoot $config $homeDir
  Remove-OcxRoot $state $homeDir
  Remove-OcxRoot $cache $homeDir
  Write-Host "Removed OCX data and configuration."
}
if (-not $NoModifyPath) {
  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  $parts = @($userPath -split ";" | Where-Object { $_ -and $_ -ne $BinDir })
  [Environment]::SetEnvironmentVariable("Path", ($parts -join ";"), "User")
}
if ($Purge) {
  Write-Host "OCX executable and user data removed."
} else {
  Write-Host "OCX executable removed. User data was left in place (use -Purge to remove it)."
}
