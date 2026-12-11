#!/bin/sh
# Checks commit subjects, one per line on stdin, against Conventional
# Commits: type(scope)!: summary, with a known type, a lowercase scope and
# summary, no trailing period, and at most 72 characters.
#
#   git log --format=%s origin/main..HEAD | scripts/check-commits.sh

pattern='^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(\([a-z0-9][a-z0-9-]*\))?!?: [a-z0-9`@./].*[^.]$'
status=0
while IFS= read -r subject; do
  [ -z "$subject" ] && continue
  if ! printf '%s\n' "$subject" | grep -Eq "$pattern"; then
    printf 'Not a Conventional Commit: %s\n' "$subject" >&2
    status=1
  elif [ "${#subject}" -gt 72 ]; then
    printf 'Longer than 72 characters: %s\n' "$subject" >&2
    status=1
  fi
done
if [ "$status" -ne 0 ]; then
  printf 'Write the subject as type(scope): summary, for example\n  fix(ui): keep a sheet open while its form submits\n' >&2
fi
exit "$status"
