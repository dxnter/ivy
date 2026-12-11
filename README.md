<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
    <img alt="Ivy" src="brand/logo-light.svg" height="64">
  </picture>
</p>

<p align="center">
  A design system for React: tokens, components and charts,<br>
  built on <a href="https://base-ui.com">Base UI</a> and <a href="https://stylexjs.com">StyleX</a>.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@dxnter/ui"><img alt="npm" src="https://img.shields.io/npm/v/@dxnter/ui?color=f97315&label=npm"></a>
  <a href="https://github.com/dxnter/ivy/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/dxnter/ivy/ci.yml?branch=main&label=ci"></a>
  <img alt="Types included" src="https://img.shields.io/npm/types/@dxnter/ui">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/dxnter/ivy?color=blue"></a>
</p>

## Packages

| Package                             | Version                                                                 | Contents                                |
| ----------------------------------- | ----------------------------------------------------------------------- | --------------------------------------- |
| [`@dxnter/ui`](packages/ui)         | ![npm](https://img.shields.io/npm/v/@dxnter/ui?color=f97315&label=)     | Tokens, themes, components and patterns |
| [`@dxnter/charts`](packages/charts) | ![npm](https://img.shields.io/npm/v/@dxnter/charts?color=f97315&label=) | Charts built on the same tokens         |
| [`@dxnter/config`](packages/config) | ![npm](https://img.shields.io/npm/v/@dxnter/config?color=f97315&label=) | Biome and TypeScript presets            |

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

Ivy follows semantic versioning. Before 1.0, a minor version may include
breaking changes; each package's changelog lists them.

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

1. Add a changeset with `pnpm changeset` for each change worth a line in the
   changelog.
2. Run `pnpm changeset version` and commit the result.
3. Push. CI checks the commit, publishes the new version to npm with
   provenance, and tags it `v<version>` with a GitHub Release built from the
   changelogs.

## Brand

The mark, wordmark and logo live in [`brand/`](brand), with the rules for
using them.

## License

[MIT](LICENSE)
