#!/usr/bin/env bash
# Remove the OCX executable. User data is kept unless --purge is explicitly passed.
set -euo pipefail
PREFIX="${OCX_HOME:-$HOME/.ocx}"
PURGE=false
for arg in "$@"; do
  case "$arg" in
    --purge) PURGE=true ;;
    --prefix=*) PREFIX="${arg#--prefix=}" ;;
    -h|--help) echo "usage: uninstall.sh [--prefix <dir>] [--purge]"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done
rm -f "$PREFIX/bin/ocx"
if $PURGE; then
  rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/ocx"
  rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/ocx"
  rm -rf "${XDG_STATE_HOME:-$HOME/.local/state}/ocx"
  rm -rf "${XDG_CACHE_HOME:-$HOME/.cache}/ocx"
  echo "Removed OCX data and configuration."
fi
echo "OCX executable removed. User data was left in place$($PURGE && echo '' || echo ' (use --purge to remove it)')."
