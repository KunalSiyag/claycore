#!/usr/bin/env bash
# Re-copy the canonical library into each template so they stay self-contained.
# Run from anywhere: bash assets/templates/sync-lib.sh
#
# The library is FLAT: every file in assets/lib/ imports its siblings as './name.js', so a
# plain `cp assets/lib/*.js <project>/src/lib/` works. This script copies the files and then
# rewrites any '../clay/name.js' style import it finds (older forks of the library used
# that layout), so a template can never end up pointing at a directory that does not exist.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lib="$here/../lib"
for t in "$here"/scene "$here"/game "$here"/world "$here"/tabletop; do
  [ -d "$t/src" ] || continue
  mkdir -p "$t/src/lib"
  for f in "$lib"/*.js; do
    sed -E "s#from '\.\./(clay|game)/([A-Za-z0-9_]+)\.js'#from './\2.js'#g" "$f" > "$t/src/lib/$(basename "$f")"
  done
  echo "synced $t/src/lib"
done
