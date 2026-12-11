# @dxnter/config

The Biome preset and TypeScript base for apps built on `@dxnter/ui`.

> [!NOTE]
> Ivy is the design system behind a handful of private applications I build
> for myself. It is public so those apps can install it from npm, not because
> it is a product. There is no support and no roadmap, issues are turned off,
> and any release may change anything those apps need changed.

## Install

```sh
pnpm add -D @dxnter/config @biomejs/biome
```

## Biome

```json
{
  "extends": ["@dxnter/config/configs/recommended"]
}
```

The preset formats with spaces, turns on Biome's recommended rules and
import sorting, and adds four rules for interface code:

| Rule            | Flags                                                 |
| --------------- | ----------------------------------------------------- |
| `colorLiteral`  | A hex color or color function in a string or template |
| `ellipsis`      | Three periods where an ellipsis character belongs     |
| `ampersand`     | "&" in visible text, accessible names and labels      |
| `transitionAll` | A transition of `all` instead of named properties     |

Mark a deliberate exception on the line before it, with the reason:

```ts
// biome-ignore lint/plugin: mask layers take an opaque color, not a token
```

Requires Biome 2.6 or later.

## TypeScript

```json
{
  "extends": "@dxnter/config/tsconfig"
}
```

Strict, with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`,
for code compiled by a bundler (`moduleResolution: "Bundler"`, no emit).

## Versions

Before 1.0, any minor version may break.
