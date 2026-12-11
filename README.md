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

In development. Nothing is published yet.

## Development

Requires Node 26.14 and pnpm 12.26.

```sh
pnpm install
pnpm site     # docs and workbench on http://localhost:5190
pnpm check    # lint, typecheck and tests
```

## License

[MIT](LICENSE)
