# @dxnter/charts

Ivy's charts for React, drawn with [Recharts](https://recharts.org) on the
tokens of `@dxnter/ui`.

> [!NOTE]
> Ivy is the design system behind a handful of private applications I build
> for myself. It is public so those apps can install it from npm, not because
> it is a product. There is no support and no roadmap, issues are turned off,
> and any release may change anything those apps need changed.

## Install

Set up `@dxnter/ui` first, as its README describes. Then:

```sh
pnpm add @dxnter/charts
```

and pre-bundle Recharts for Vite's dev server beside Base UI:

```ts
optimizeDeps: {
  include: ["@dxnter/ui > @base-ui/react", "@dxnter/charts > recharts"],
},
```

## Use

```tsx
import { Sparkline } from "@dxnter/charts";

<Sparkline label="Orders" values={[3, 5, 4, 8, 6, 9, 12]} />;
```

## Versions

Before 1.0, any minor version may break.
