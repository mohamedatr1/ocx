#!/usr/bin/env bash
# OCX installer. Downloads only from an explicit HTTPS release base or installs a local binary.
set -euo pipefail

APP=ocx
PREFIX="${OCX_HOME:-$HOME/.ocx}"
VERSION=""
BASE_URL="${OCX_RELEASES_URL:-}"
BINARY=""
MODIFY_PATH=true

usage() {
  cat <<EOF
OCX installer

Usage: install.sh --binary <path> [--prefix <dir>] [--no-modify-path]
       install.sh --base-url <https-url> --version <version> [--prefix <dir>]

Options:
  -b, --binary <path>    Install a local OCX binary (no download)
      --base-url <url>   HTTPS base URL containing <version>/release-manifest.json
  -v, --version <ver>    OCX version to install
      --prefix <dir>     Install directory (default: \$OCX_HOME or ~/.ocx)
      --no-modify-path   Do not add the install directory to shell profiles
  -h, --help             Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -b|--binary) BINARY="${2:-}"; shift 2 ;;
    -v|--version) VERSION="${2:-}"; shift 2 ;;
    --base-url) BASE_URL="${2:-}"; shift 2 ;;
    --prefix) PREFIX="${2:-}"; shift 2 ;;
    --no-modify-path) MODIFY_PATH=false; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown option: $1" >&2; usage; exit 2 ;;
  esac
done

mkdir -p "$PREFIX/bin"
TARGET="$PREFIX/bin/$APP"

install_binary() {
  local source="$1"
  [[ -f "$source" ]] || { echo "binary not found: $source" >&2; exit 2; }
  cp "$source" "$TARGET"
  chmod 755 "$TARGET"
}

if [[ -n "$BINARY" ]]; then
  install_binary "$BINARY"
else
  [[ -n "$VERSION" ]] || { echo "--version is required with --base-url" >&2; exit 2; }
  [[ "$BASE_URL" == https://* ]] || { echo "--base-url must use HTTPS" >&2; exit 2; }
  command -v curl >/dev/null || { echo "curl is required" >&2; exit 2; }
  command -v python3 >/dev/null || { echo "python3 is required to verify the release manifest" >&2; exit 2; }
  manifest_url="${BASE_URL%/}/$VERSION/release-manifest.json"
  manifest="$(curl -fsS --max-redirs 0 "$manifest_url")"
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  case "$os" in
    darwin) os=darwin ;;
    linux) os=linux ;;
    *) echo "unsupported OS: $os" >&2; exit 2 ;;
  esac
  arch="$(uname -m)"
  case "$arch" in
    x86_64|amd64) arch=x64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) echo "unsupported architecture: $arch" >&2; exit 2 ;;
  esac
  read -r file sha < <(printf '%s' "$manifest" | python3 -c '
import json,sys
m=json.load(sys.stdin)
if m.get("format") != "ocx-release-manifest" or m.get("version") != 1:
    raise SystemExit("unsupported release manifest")
want=sys.argv[1]
for a in m.get("artifacts", []):
    if a.get("platform") == want:
        sha=a.get("sha256","")
        if len(sha) != 64 or any(c not in "0123456789abcdefABCDEF" for c in sha):
            raise SystemExit("invalid SHA-256")
        print(a["file"], sha); break
else:
    raise SystemExit(1)
' "$os-$arch")
  [[ -n "${file:-}" && -n "${sha:-}" ]] || { echo "no artifact for $os-$arch" >&2; exit 3; }
  tmp="$(mktemp)"
  trap 'rm -f "$tmp"' EXIT
  curl -fsS --max-redirs 0 "${BASE_URL%/}/$VERSION/$file" -o "$tmp"
  if command -v sha256sum >/dev/null; then actual="$(sha256sum "$tmp" | awk '{print $1}')"; else actual="$(shasum -a 256 "$tmp" | awk '{print $1}')"; fi
  [[ "$actual" == "$sha" ]] || { echo "SHA-256 verification failed" >&2; exit 1; }
  install_binary "$tmp"
fi

OCX_IMPORT_OPENCODE=1 "$TARGET" version --json >/dev/null
if $MODIFY_PATH; then
  line="export PATH=\"$PREFIX/bin:\$PATH\" # OCX"
  for profile in "$HOME/.bashrc" "$HOME/.zshrc" "$HOME/.profile"; do
    [[ -f "$profile" ]] || continue
    grep -q "# OCX" "$profile" || printf '\n%s\n' "$line" >> "$profile"
  done
fi
echo "OCX installed at $TARGET"
echo "Add $PREFIX/bin to PATH if needed."
