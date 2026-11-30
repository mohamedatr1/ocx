# OCX installer for Windows.
# Downloads only from an explicit HTTPS release base or installs a local binary.
[CmdletBinding()]
param(
  [string]$Binary,
  [string]$BaseUrl = $env:OCX_RELEASES_URL,
  [string]$Version,
  [string]$Prefix = "$env:LOCALAPPDATA\ocx",
  [switch]$NoModifyPath
)

$ErrorActionPreference = "Stop"
$App = "ocx.exe"
$BinDir = Join-Path $Prefix "bin"
$Target = Join-Path $BinDir $App
New-Item -ItemType Directory -Force -Path $BinDir | Out-Null

function Install-Binary([string]$Source) {
  if (-not (Test-Path $Source)) { throw "binary not found: $Source" }
  Copy-Item -LiteralPath $Source -Destination $Target -Force
  Unblock-File -LiteralPath $Target -ErrorAction SilentlyContinue
}

if ($Binary) {
  Install-Binary $Binary
} else {
  if (-not $Version) { throw "--Version is required with -BaseUrl" }
  if (-not $BaseUrl) { throw "-BaseUrl or OCX_RELEASES_URL is required, or pass -Binary" }
  $uri = [Uri]$BaseUrl
  if ($uri.Scheme -ne "https") { throw "release base URL must use HTTPS" }
  $manifestUrl = "$($BaseUrl.TrimEnd('/'))/$Version/release-manifest.json"
  $manifest = Invoke-RestMethod -Uri $manifestUrl -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop
  if ($manifest.format -ne "ocx-release-manifest" -or $manifest.version -ne 1) { throw "unsupported release manifest" }
  $arch = switch ($env:PROCESSOR_ARCHITECTURE) { "ARM64" { "arm64" } "AMD64" { "x64" } default { "x64" } }
  $platform = "win32-$arch"
  $artifact = $manifest.artifacts | Where-Object { $_.platform -eq $platform } | Select-Object -First 1
  if (-not $artifact) { throw "no artifact for $platform" }
  if ($artifact.sha256 -notmatch '^[0-9a-fA-F]{64}$') { throw "release manifest has an invalid SHA-256" }
  $temp = Join-Path ([IO.Path]::GetTempPath()) ("ocx-" + [Guid]::NewGuid().ToString("N") + ".exe")
  try {
    Invoke-WebRequest -Uri "$($BaseUrl.TrimEnd('/'))/$Version/$($artifact.file)" -OutFile $temp -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop
    $hash = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -ne $artifact.sha256.ToLowerInvariant()) { throw "SHA-256 verification failed" }
    Install-Binary $temp
  } finally {
    Remove-Item -LiteralPath $temp -Force -ErrorAction SilentlyContinue
  }
}

$previousImport = $env:OCX_IMPORT_OPENCODE
$env:OCX_IMPORT_OPENCODE = "1"
try {
  & $Target version --json | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "the installed OCX binary failed its verification run" }
} finally {
  if ($null -eq $previousImport) { Remove-Item Env:OCX_IMPORT_OPENCODE -ErrorAction SilentlyContinue }
  else { $env:OCX_IMPORT_OPENCODE = $previousImport }
}

if (-not $NoModifyPath) {
  $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
  $parts = @($userPath -split ";" | Where-Object { $_ })
  if ($parts -notcontains $BinDir) {
    $newPath = (@($parts) + $BinDir) -join ";"
    [Environment]::SetEnvironmentVariable("Path", $newPath, "User")
    Write-Host "Added $BinDir to the user PATH. Open a new terminal to use it."
  }
}
Write-Host "OCX installed at $Target"
