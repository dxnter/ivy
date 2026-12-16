# @dxnter/ui

Ivy's tokens, themes and components for React, built on
[Base UI](https://base-ui.com) and [StyleX](https://stylexjs.com).

> [!NOTE]
> Ivy is the design system behind a handful of private applications I build
> for myself. It is public so those apps can install it from npm, not because
> it is a product. There is no support and no roadmap, issues are turned off,
> and any release may change anything those apps need changed.

## Install

```sh
pnpm add @dxnter/ui @stylexjs/stylex react react-dom
pnpm add -D @stylexjs/unplugin
```

## Compile its styles

The package ships its `stylex.create` and `defineVars` calls uncompiled, so
the app's StyleX compiler builds them into one stylesheet with the app's own
styles. In Vite:

```ts
import { unplugin as stylex } from "@stylexjs/unplugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    }),
    react(),
  ],
  optimizeDeps: { include: ["@dxnter/ui > @base-ui/react"] },
});
```

The StyleX plugin finds `@dxnter/ui` through its peer dependency on StyleX and
keeps it out of the dev server's dependency pre-bundling, so its styles
compile. The `include` pre-bundles Base UI in its place, since some of Base
UI's own dependencies are CommonJS.

## Test with Vitest

A test that renders Ivy's components needs the same StyleX plugin, and
Vitest runs packages in `node_modules` without the plugins unless they are
inlined:

```ts
import { unplugin as stylex } from "@stylexjs/unplugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      runtimeInjection: false,
      unstable_moduleResolution: { type: "commonJS" },
    }),
  ],
  test: {
    environment: "happy-dom",
    server: { deps: { inline: [/@dxnter\/ui/] } },
  },
});
```

Without the `inline`, the first test fails with "Unexpected
'stylex.defineConsts' call at runtime".

## Import the CSS and fonts

Once, at the app's root:

```ts
import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
```

`fonts` self-hosts IBM Plex Sans and Geist Mono, and declares a fallback for
Plex that takes the same room, so text does not move when the face arrives.
To have the face before the first frame, preload its Latin file
(`ibm-plex-sans-latin-wght-normal`) from the page's head. `tokens.css` defines the tokens as
CSS custom properties for light and dark, following the system theme.
`base.css` sets the page's text and canvas and the behavior of touch screens
and installed apps, in a cascade layer the app's own rules override.

## Use the tokens

Style an app's own elements from the same tokens:

```ts
import { color, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  note: { color: color.textMuted, padding: space[4] },
});
```

## Native apps

`kotlin/IvyTokens.kt` carries the same tokens to an app written in Kotlin with
Compose: `IvyColors.Light` and `IvyColors.Dark`, then `IvyText`, `IvyRadius`
and `IvySpace`. Copy it into the app from the installed package, so it moves
with the version the web pins:

```kotlin
import io.github.dxnter.ivy.IvyColors
import io.github.dxnter.ivy.IvySpace

Text("Ready", color = IvyColors.Dark.textMuted, modifier = Modifier.padding(IvySpace.s4))
```

## Versions

Before 1.0, any minor version may break.
