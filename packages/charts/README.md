# @dxnter/charts

Ivy's charts for React, drawn with [Recharts](https://recharts.org) on the
tokens of `@dxnter/ui`.

> [!NOTE]
> Ivy is the design system I build all of my apps on, and its look suits
> them. Install it as it is, fork it, or take the parts you want. I don't
> offer support or keep a roadmap, issues are turned off, and any release may
> change whatever my apps need changed.

## Install

Set up `@dxnter/ui` first, as its README describes. Then:

```sh
pnpm add @dxnter/charts
```

`ivy()` from `@dxnter/ui/vite` finds the package and pre-bundles Recharts
for Vite's dev server beside Base UI, so the Vite config needs no change.

## Use

```tsx
import { Sparkline } from "@dxnter/charts";

<Sparkline label="Orders" values={[3, 5, 4, 8, 6, 9, 12]} />;
```

## Versions

Before 1.0, any minor version may break.
