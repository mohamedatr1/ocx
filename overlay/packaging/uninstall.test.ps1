$ErrorActionPreference = "Stop"
$tmp = Join-Path $env:TEMP ("ocx-uninstall-test-" + [Guid]::NewGuid().ToString("N"))
$install = Join-Path $tmp "install"
$data = Join-Path $tmp "data"
$config = Join-Path $tmp "config"
$state = Join-Path $tmp "state"
$cache = Join-Path $tmp "cache"
try {
  foreach ($dir in @((Join-Path $install "bin"), $data, $config, $state, $cache)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
  }
  Set-Content -LiteralPath (Join-Path $install "bin/ocx.exe") -Value "bin"
  Set-Content -LiteralPath (Join-Path $data "index.db") -Value "data"
  Set-Content -LiteralPath (Join-Path $config "config.jsonc") -Value "config"
  Set-Content -LiteralPath (Join-Path $state "state.json") -Value "state"
  Set-Content -LiteralPath (Join-Path $cache "cache.bin") -Value "cache"
  $env:OCX_DATA_DIR = $data
  $env:OCX_CONFIG_DIR = $config
  $env:OCX_STATE_DIR = $state
  $env:OCX_CACHE_DIR = $cache
  & "$PSScriptRoot/uninstall.ps1" -Prefix $install -Purge -NoModifyPath
  foreach ($path in @($data, $config, $state, $cache, (Join-Path $install "bin/ocx.exe"))) {
    if (Test-Path -LiteralPath $path) { throw "left behind: $path" }
  }
  Write-Host "uninstaller purge test passed"
} finally {
  Remove-Item Env:OCX_DATA_DIR -ErrorAction SilentlyContinue
  Remove-Item Env:OCX_CONFIG_DIR -ErrorAction SilentlyContinue
  Remove-Item Env:OCX_STATE_DIR -ErrorAction SilentlyContinue
  Remove-Item Env:OCX_CACHE_DIR -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
