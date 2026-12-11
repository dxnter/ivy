# Ivy

Ivy is the design system every app in this account is built from: tokens and
themes, components on Base UI, charts, and the Biome and TypeScript presets that
keep an app on the system. It replaces the per-app copies of a UI kit that
apps vendor today. Its packages (`@dxnter/ui`, `@dxnter/charts`,
`@dxnter/config`) are published publicly to npm; the apps that use them stay
private.

## Public by design: fixtures only

Everything committed here will be public, history included: code, docs, commit
messages, fixtures and screenshots. Write every commit as if it were already
published.

- Every screen, story, example and test renders **fixtures**: invented people,
  items, amounts, dates and places, written from scratch rather than adapted
  from real records.
- Never name a consuming app or its repository, here or in an issue. Describe
  what a screen needs in design terms (an overview of many small charts, a long
  ledger table, a record with a photo gallery). An app's domain model, schema,
  routes, business rules, hosts and data stay in its own repository, and work
  an app needs from Ivy is tracked there, not here.
- Screenshots of the real apps stay outside this repository. The audit commits
  findings about patterns, never captures of real screens.
- Personal details stay out entirely: names, addresses, accounts, money,
  family, health, location and employer. The one exception is the
  owner's name as copyright holder in `LICENSE`.

When a change would need any of that to make sense, stop and ask the owner
instead of committing it.

## Working on the design

- Read `docs/design/notes.md` before changing tokens, components or charts. It
  is the current interpretation of where Ivy is headed, including what is still
  open.
- A settled choice gets a record in `docs/design/decisions/`, numbered in
  order: what was decided, why, and its consequences. Notes describe the
  direction; decisions are what has been agreed.
- The owner decides by looking. Present a design choice as options rendered
  side by side, in light and dark, rather than as a description.
- A component is finished when the reference screens built from it look right
  in both themes, at phone and desktop widths, with every state shown:
  hover, focus, active, disabled, loading, empty and error.

## Writing

- American English everywhere: code, tokens, docs, commit messages and
  interface copy. `color`, `behavior`, `gray`, `center`, never the British
  forms.
