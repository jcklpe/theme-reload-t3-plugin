#!/usr/bin/env bash
set -euo pipefail

plugin_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source_dir="${1:?Usage: bash apply.sh /path/to/t3-source}"
web_src="$source_dir/apps/web/src"

[ -f "$web_src/themePalette.ts" ] || { echo "Not a T3 Code source checkout: $source_dir" >&2; exit 1; }
for patch in "$plugin_dir"/patches/*.patch; do
  if ! git -C "$source_dir" apply --whitespace=nowarn "$patch"; then
    printf 'Theme reload patch failed: %s\n' "$(basename "$patch")" >&2
    exit 1
  fi
done
cp "$plugin_dir/src/themeFileReload.ts" "$web_src/themeFileReload.ts"
