# Oxlint and Oxfmt

Ivy and `@dxnter/config` lint with Oxlint and format with Oxfmt, in place of
Biome. The lint preset starts from Cloudflare's, which builds on
`@nkzw/oxlint-config`, and adds Ivy's rules as a JavaScript plugin.

## Why

Most code in these repositories is written by coding agents, and the linter
is what keeps an agent on the conventions without a reviewer repeating them.
That asks three things of it:

- **Rules that know the types.** Oxlint runs typescript-eslint's type-aware
  rules on `tsrs`, a port of the TypeScript checker, so a floating promise or
  an unsafe assertion is caught with the same types `tsc` sees.
- **Custom rules written as code.** Biome's Grit plugins match text patterns
  and cannot fix what they find. Oxlint's plugins use ESLint's rule API, so a
  rule walks the syntax tree, carries a fix, and is tested with `RuleTester`
  like any other code.
- **A shared preset worth inheriting.** Cloudflare's preset is maintained,
  licensed for reuse, and strict in the way an agent needs: it catches the
  shortcuts that pass review because they look plausible. Writing that list
  again would be a second, smaller copy of it.

Oxfmt formats as Prettier does, and both tools come from one project, so a
repository installs one toolchain.

## The rules

- Every rule is an error. Categories stay off, so an upgrade turns nothing
  on, and warnings fail the run.
- A suppression names its rule and gives a reason after `--`, and one that no
  longer suppresses anything is an error. The reason is how the next reader
  learns the exception was meant.
- `base` takes Cloudflare's preset with the changes the package README lists
  and the accessibility rules Biome's recommended set held.
- `recommended` adds the interface rules, among them the hover check that
  `scripts/check-conventions.ts` made by text matching until now.

## Consequences

- `@dxnter/config` 0.4.0 replaces the Biome configs. A repository on 0.3
  moves with the `adopt-dxnter-config` skill the package ships.
- `pnpm check` runs `oxfmt --check` and `oxlint` first. The conventions script
  keeps the checks that read the whole repository: spelling, private names,
  images and decision numbering.
- Oxlint's JavaScript plugins and Oxfmt are younger than Biome. A breaking
  change in either reaches every repository through this package, and is
  fixed here once.
