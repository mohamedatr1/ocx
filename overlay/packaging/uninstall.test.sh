#!/usr/bin/env bash
set -euo pipefail
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
install="$tmp/install"
data="$tmp/data"
config="$tmp/config"
state="$tmp/state"
cache="$tmp/cache"
mkdir -p "$install/bin" "$data" "$config" "$state" "$cache"
echo bin > "$install/bin/ocx"
echo data > "$data/index.db"
echo config > "$config/config.jsonc"
echo state > "$state/state.json"
echo cache > "$cache/cache.bin"
HOME="$tmp/home" \
  OCX_DATA_DIR="$data" \
  OCX_CONFIG_DIR="$config" \
  OCX_STATE_DIR="$state" \
  OCX_CACHE_DIR="$cache" \
  bash "$(dirname "$0")/uninstall.sh" --prefix "$install" --purge
for path in "$data" "$config" "$state" "$cache" "$install/bin/ocx"; do
  [[ ! -e "$path" ]] || { echo "left behind: $path" >&2; exit 1; }
done
echo "uninstaller purge test passed"
