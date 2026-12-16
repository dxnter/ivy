<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
    <img alt="Ivy" src="brand/logo-light.svg" height="64">
  </picture>
</p>

<p align="center">
  A React design system and the lint rules that enforce it,<br>
  from colors and components to interface copy.
</p>

Ivy is the design system I build all of my apps on: tokens for light and
dark, components on [Base UI](https://base-ui.com) styled with
[StyleX](https://stylexjs.com), and charts drawn with the same tokens. It
also ships the Oxlint, Oxfmt and TypeScript presets that hold an app to all
of that. A color written as a hex value, a `<button>` where Ivy has a
component, or an error message worded the wrong way fails the check.

I started Ivy because my apps kept drifting apart. Each one carried its own
copy of a UI kit, a fix made in one never reached the others, and the coding
agents I build with made different design decisions in each app. Rules I
wrote down were followed some of the time, but a linter reports a broken
rule every time. So Ivy turns my conventions into checks and publishes them
with the components, and one release updates every app.

The components work on their own, but most of the benefit comes from using
the components and the presets together. To
start an app on Ivy, follow [Start a new app](https://ivy.foster.sh/new-app),
which has a prompt you can hand to an agent.

The look is mine and suits my apps. Install Ivy as it is, fork it, or take
the parts you want. I don't offer support, and issues are turned off.

## Packages

| Package                             | Contents                                              |
| ----------------------------------- | ----------------------------------------------------- |
| [`@dxnter/ui`](packages/ui)         | Tokens, themes, components and patterns               |
| [`@dxnter/charts`](packages/charts) | Charts built on the same tokens                       |
| [`@dxnter/config`](packages/config) | Oxlint, Oxfmt and TypeScript presets, and Ivy's rules |

The [documentation](https://ivy.foster.sh) covers every component and rule,
and serves each page as Markdown, listed in
[`llms.txt`](https://ivy.foster.sh/llms.txt).

## Versioning

The three packages are released together and always share one version. Ivy
follows semantic versioning: before 1.0, a minor version may include breaking
changes, and each package's changelog lists them.

## Development

Requires Node 26.14 and pnpm 12.26. `pnpm install` turns on a commit-msg hook
that holds every commit to Conventional Commits, which CI checks again.

```sh
pnpm install
pnpm site     # docs and workbench on http://localhost:5190
pnpm check    # lint, typecheck and tests
pnpm build    # build the published packages to dist
```

## Releasing

Run `pnpm changeset` with each change that affects package users. Commit
the resulting file with the change. Several changesets can ship together.

The owner decides when to release the pending changesets.

1. Start from a clean checkout of the latest `origin/main`. Install with
   `pnpm install --frozen-lockfile`. Run `pnpm changeset status --since=origin/main`
   to review pending changesets. Stop if there are none.
2. Run `pnpm changeset version`. Review the consumed changesets, the three
   package versions and the changelogs. Preview the combined notes with
   `scripts/release-notes.sh <version>`.
3. Run `pnpm check` and `pnpm build`. Sign the release commit with the
   subject `chore(ivy): release <version>` and push it to `main`. If the
   branch has advanced, prepare the release again from the new tip.
4. Follow the CI run. Verify the three package versions on npm and GitHub
   Packages and the GitHub Release at `v<version>`.

CI starts publication only when the shared version changes on `main`.
If publication fails, rerun the failed jobs on the original release run.
If the run was canceled while waiting, rerun that workflow in full.
Existing package versions and the GitHub Release are skipped on retry.

To restore only the GitHub Packages mirror, open **Actions → CI → Run
workflow** on `main` and enter the current version without the `v` prefix.
CI builds from the original release tag and leaves npm and the GitHub
Release alone.

## Brand

The mark, wordmark and logo live in [`brand/`](brand), with the rules for
using them.

## License

[MIT](LICENSE)
