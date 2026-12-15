# Ivy

Ivy is a public design system; the apps built on it are private. `pnpm check`
enforces what can be checked (tokens over literal colors, American spelling,
hover behind a fine pointer, decision numbering, commit format). This file
holds what it cannot.

## Public repository, private apps

Never name, describe or hint at the private apps that use Ivy, in any file,
comment or commit message. Write each change as a need of the design system:
every line should make sense to someone who has never seen those apps. The
check rejects the names listed in the gitignored `.private-names`; a hint is
yours to catch.

Everything committed is public, history included. Screens, stories, examples
and tests render fixtures: invented people, items, amounts, dates and places,
written from scratch rather than adapted from real records. Personal details
(names, addresses, accounts, money, family, health, location, employer) stay
out. When a change would need any of that to make sense, stop and ask the
owner.

## Design

- The owner decides by looking: present a design choice as options rendered
  side by side, in light and dark.
- A component is finished when the site shows it in both themes, at phone and
  desktop widths, in every state: hover, focus, active, disabled, loading,
  empty and error.

## Releases

Include a changeset in the same PR as any change that affects package users.
Describe what changes for them. Use a patch for fixes and a minor for new
features. Before 1.0, use a minor for breaking changes and label them
**Breaking** with migration steps. Skip changesets for docs, CI, internal
tooling and refactors that leave published behavior unchanged.

Only cut a release when the owner asks. Follow [Releasing](README.md#releasing)
from a clean, current `origin/main`. Let Changesets choose the shared version.
After pushing the signed release commit, follow the run through publication
and verify the GitHub Release and all three packages in both registries.
