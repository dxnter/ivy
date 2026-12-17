---
name: adopt-dxnter-config
description: Move a repository onto @dxnter/config's Oxlint and Oxfmt presets, from Biome, ESLint or Prettier, or upgrade it to a new @dxnter/config release. Use when adopting @dxnter/config, replacing Biome, or when a @dxnter/config upgrade brings new lint findings.
---

# Adopt @dxnter/config

The presets are the standard; the repository comes into line with them. Each
finding is fixed in the code, or excepted on its line with a reason. The
preset is never weakened repository-wide to make a run pass.

The package README (`node_modules/@dxnter/config/README.md`) describes the
presets, every custom rule and the exception syntax. Read it first. A
repository already on `@dxnter/config` goes straight to
[Upgrading](#upgrading).

## 1. Baseline

Record what the repository runs today: its lint and format tools, their
config files, the `check`, `lint` and `format` scripts, CI steps, git hooks
(lefthook, husky, lint-staged), and every suppression comment
(`biome-ignore`, `eslint-disable`, `prettier-ignore`). Note any custom rule
the repository wrote itself (Grit plugins, ESLint rules, `.oxlintrc.json`).

Done when that list exists and the current check passes on a clean tree, so
every later failure belongs to the migration.

## 2. Swap the tools

```sh
pnpm add -D @dxnter/config oxlint oxfmt tsrs
```

Choose the preset:

- **An app built on `@dxnter/ui`:** `recommended`.
- **An interface not on `@dxnter/ui`:** `base` plus the interface rules that
  hold without Ivy, as the README's "An interface without Ivy" shows.
- **Anything else:** `base`.

Write `oxlint.config.ts` and `oxfmt.config.ts` from the README. Carry over
the repository's own ignores, and list generated files in both configs'
`ignorePatterns`.

A copied component library that is due to be replaced by `@dxnter/ui` is
replaced, not fixed. List its folder in `oxlint.config.ts`'s
`ignorePatterns` under a comment that names it as debt until the move, and
bring everything else into line. New code is written under the preset from
the first commit; the ignore entry leaves with the folder, and the app then
moves to `recommended`.

For each custom rule from the baseline: delete it when a preset rule covers
it (compare messages, not names), keep it as a rule in the repository's
config when it is about this repository alone, and tell the owner when it
would hold in every repository, since then it belongs in `@dxnter/config`.

Remove the old tools' packages and config files, and point every script, CI
step and hook at `oxfmt` and `oxlint`. Every linted file must sit in a
`tsconfig.json`; a file outside one reaches the type-aware rules as error
types and floods `no-unsafe-*`.

Done when `grep -rniE "biome|eslint|prettier"` outside `node_modules`, lock
files and changelogs finds only deliberate mentions.

## 3. Format

Run `oxfmt` and commit the result alone (`style: format with oxfmt`), so the
formatting churn never hides a code change.

## 4. Convert suppressions

Rewrite each suppression from the baseline as an Oxlint directive that keeps
its reason after `--`:

| Before                                         | After                                                 |
| ---------------------------------------------- | ----------------------------------------------------- |
| `// biome-ignore lint/group/rule: reason`      | `// oxlint-disable-next-line <oxlint rule> -- reason` |
| `{/* biome-ignore lint/group/rule: reason */}` | `{/* oxlint-disable-next-line <oxlint rule> -- … */}` |
| `// biome-ignore-all lint/group/rule: reason`  | `/* oxlint-disable <oxlint rule> -- reason */`        |
| `// eslint-disable-next-line rule -- reason`   | `// oxlint-disable-next-line <oxlint rule> -- reason` |

Biome's names map to the ESLint plugin rules Oxlint implements:
`noArrayIndexKey` is `react/no-array-index-key`,
`useExhaustiveDependencies` is `react/exhaustive-deps`,
`useFocusableInteractive` is `jsx-a11y/interactive-supports-focus`, and so
on; `oxlint --rules` lists them. `useSemanticElements` maps to
`jsx-a11y/prefer-tag-over-role`, which the preset leaves off, so its
suppressions go. A Grit plugin's suppression maps to the `ivy/` rule that
replaced it.

Then run `oxlint` and read every "unused oxlint-disable directive". Oxlint
reports most JSX findings on the attribute line, where Biome reported the
element, so move such a directive down to the reported line. Delete one
whose finding Oxlint does not raise at all.

Done when no old suppression remains and `oxlint` reports no unused
directive.

## 5. Autofix

Run `oxlint --fix`, then `oxfmt`, and commit (`style: apply oxlint fixes`).
Before committing, run the typecheck and read the diff. A fix also rewrites
code that holds a pattern as data, such as a test fixture or a rule's own
source: restore those, and exempt those files from that rule with an
override in `oxlint.config.ts`. And `tsrs` occasionally calls an assertion
unnecessary that `tsc` still needs: put that assertion back.

## 6. Fix by rule

Group the remaining findings by rule (`oxlint --format=json`). Take one rule
at a time, fix every finding of it, and commit it alone
(`fix: satisfy <rule>`), so each commit reviews as one idea.

Fix the code wherever a correct fix exists: narrow instead of asserting,
name the type, handle the promise, rewrite the copy. Except a line only when
the rule is wrong for that line, with a reason that says why the code is
right. When a rule is wrong for a whole category of code, stop and tell the
owner, with the count and an example; the change belongs in
`@dxnter/config`, where every repository gets it.

To change an inherited rule's options, use the key the preset uses
(`import-x/no-namespace`, `@typescript-eslint/no-misused-promises`); the same
rule under another prefix is a separate key and loses.

## 7. Verify

Done when, on a clean tree, `oxfmt --check && oxlint` exits 0, and the
repository's typecheck, tests and build pass. Report the commits, every
exception added with its reason, and any preset change you proposed.

## Upgrading

Update `@dxnter/config`, `oxlint`, `oxfmt` and `tsrs` together, then read
`node_modules/@dxnter/config/CHANGELOG.md` for every version between the old
one and the new. Apply what it says to change in the repository's configs,
then run steps 5 to 7 on the new findings.

One rule holds only for some repositories. `dxnter/no-browser-state-in-render`
guards against a server's render and the browser's first render differing,
which cannot happen in an app that renders only in the browser: `createRoot`
and no server rendering or prerendering anywhere. Confirm that from the
entry points and build config, then turn the rule off for that app's
source in one override whose comment says so, rather than suppressing each
line. Anywhere a page is prerendered or rendered on a server, fix each
finding as its message says.

`ivy/chart-time-zone` asks each chart of times for a `timeZone`. Pass the
zone the times belong in: `"UTC"` for fixtures and logs, a fixed zone for
times of one place, or a zone the server already knows, such as the
account's. Do not read the reader's zone from the browser to pass it; that
differs between server and browser just as the default does.
