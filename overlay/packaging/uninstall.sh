#!/usr/bin/env bash
# Remove the OCX executable. User data is kept unless --purge is explicitly passed.
set -euo pipefail
HOME_DIR="${HOME:-${USERPROFILE:-}}"
[[ -n "$HOME_DIR" ]] || { echo "HOME is not set" >&2; exit 2; }
PREFIX="${OCX_HOME:-$HOME_DIR/.ocx}"
PURGE=false
for arg in "$@"; do
  case "$arg" in
    --purge) PURGE=true ;;
    --prefix=*) PREFIX="${arg#--prefix=}" ;;
while [[ $# -gt 0 ]]; do
  case "$1" in
    --purge) PURGE=true; shift ;;
    --prefix) PREFIX="${2:-}"; shift 2 ;;
    --prefix=*) PREFIX="${1#--prefix=}"; shift ;;
    -h|--help) echo "usage: uninstall.sh [--prefix <dir>] [--purge]"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done
rm -f "$PREFIX/bin/ocx"
if $PURGE; then
  rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/ocx"
  rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/ocx"
  rm -rf "${XDG_STATE_HOME:-$HOME/.local/state}/ocx"
  rm -rf "${XDG_CACHE_HOME:-$HOME/.cache}/ocx"
  remove_ocx_root() {
    local root="$1"
    [[ -n "$root" && "$root" != "/" && "$root" != "$HOME_DIR" ]] || { echo "refusing unsafe OCX data path: $root" >&2; exit 1; }
    rm -rf "$root"
  }
  remove_ocx_root "${OCX_DATA_DIR:-${XDG_DATA_HOME:-$HOME_DIR/.local/share}/ocx}"
  remove_ocx_root "${OCX_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME_DIR/.config}/ocx}"
  remove_ocx_root "${OCX_STATE_DIR:-${XDG_STATE_HOME:-$HOME_DIR/.local/state}/ocx}"
  remove_ocx_root "${OCX_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME_DIR/.cache}/ocx}"
  echo "Removed OCX data and configuration."
fi
echo "OCX executable removed. User data was left in place$($PURGE && echo '' || echo ' (use --purge to remove it)')."
if $PURGE; then
  echo "OCX executable and user data removed."
else
  echo "OCX executable removed. User data was left in place (use --purge to remove it)."
fi
