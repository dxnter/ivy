#!/bin/sh
# Prints the GitHub Release notes for one version: each package's changelog
# section for that version, under the package's name. The packages release
# together, so one release carries all three.
#
#   scripts/release-notes.sh 0.1.0

set -eu
version=$1
cd "$(dirname "$0")/.."

for package in ui charts config; do
  changelog=packages/$package/CHANGELOG.md
  section=$(awk -v heading="## $version" '
    $0 == heading { found = 1; next }
    found && /^## / { exit }
    found { print }
  ' "$changelog" | sed '/./,$!d')
  if [ -z "$section" ]; then
    printf '%s has no section for %s\n' "$changelog" "$version" >&2
    exit 1
  fi
  # .changeset/changelog.ts writes one line per dependency; a line per
  # commit of a dependency means it was not used.
  if printf '%s\n' "$section" | grep -q '^- Updated dependencies'; then
    printf '%s lists "Updated dependencies" for %s; version with .changeset/changelog.ts\n' "$changelog" "$version" >&2
    exit 1
  fi
  printf '## @dxnter/%s\n\n%s\n\n' "$package" "$section"
done
