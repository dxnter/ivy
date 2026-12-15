<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
    <img alt="Ivy" src="brand/logo-light.svg" height="64">
  </picture>
</p>

<p align="center">
  A design system: tokens, components and charts for React,<br>
  built on <a href="https://base-ui.com">Base UI</a> and <a href="https://stylexjs.com">StyleX</a>, with the same tokens for Compose.
</p>

## Packages

| Package                             | Contents                                |
| ----------------------------------- | --------------------------------------- |
| [`@dxnter/ui`](packages/ui)         | Tokens, themes, components and patterns |
| [`@dxnter/charts`](packages/charts) | Charts built on the same tokens         |
| [`@dxnter/config`](packages/config) | Oxlint, Oxfmt and TypeScript presets    |

## Quick start

```sh
pnpm add @dxnter/ui @stylexjs/stylex react react-dom
pnpm add -D @stylexjs/unplugin
```

```tsx
import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import { Button } from "@dxnter/ui";

export function App() {
  return <Button variant="primary">Save</Button>;
}
```

Ivy ships its StyleX uncompiled, so the app's StyleX compiler builds both into
one stylesheet. The [`@dxnter/ui` README](packages/ui#readme) covers the Vite
setup; each package's README covers its own.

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
