# Ivy

A design system for React: tokens, components and charts, built on
[Base UI](https://base-ui.com) and [StyleX](https://stylexjs.com).

> [!NOTE]
> Ivy is the design system behind a handful of private applications I build
> for myself. It is public so those apps can install it from npm, not because
> it is a product. There is no support and no roadmap, issues are turned off,
> and any release may change anything those apps need changed.

## Packages

| Package          | Contents                                |
| ---------------- | --------------------------------------- |
| `@dxnter/ui`     | Tokens, themes, components and patterns |
| `@dxnter/charts` | Charts built on the same tokens         |
| `@dxnter/config` | Biome and TypeScript presets            |

## Status

Before 1.0, any minor version may break. Each package's README says how to
install and set it up.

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

## License

[MIT](LICENSE)
