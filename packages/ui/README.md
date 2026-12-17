# @dxnter/ui

Ivy's tokens, themes and components for React, built on
[Base UI](https://base-ui.com) and [StyleX](https://stylexjs.com).

> [!NOTE]
> Ivy is the design system I build all of my apps on, and its look suits
> them. Install it as it is, fork it, or take the parts you want. I don't
> offer support or keep a roadmap, issues are turned off, and any release may
> change whatever my apps need changed.

## Install

```sh
pnpm add @dxnter/ui @stylexjs/stylex react react-dom
pnpm add -D @stylexjs/unplugin vite
```

## Compile its styles

The package ships its `stylex.create` and `defineVars` calls uncompiled, so
the app's StyleX compiler builds them into one stylesheet with the app's own
styles. In Vite 8, `@dxnter/ui/vite` sets that up:

```ts
import { ivy } from "@dxnter/ui/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [ivy(), react()],
});
```

`ivy()` returns StyleX's plugin with Ivy's settings and a plugin for the rest
of the config:

- It pre-bundles Base UI for the dev server, and Recharts when the app has
  `@dxnter/charts`. The StyleX plugin keeps `@dxnter/ui` out of pre-bundling
  so its styles compile, and some of Base UI's own dependencies are CommonJS.
- In a build, it limits StyleX's stylesheet to the styles of the modules the
  bundle keeps code from, and of every `.stylex.*` file. StyleX on its own
  writes the styles of every module it compiles, including those tree
  shaking removes, so an app would ship the CSS of components it never
  renders.
- It turns on Rolldown's lazy barrel, so a build compiles only the modules of
  `@dxnter/ui` that the app imports, which keeps the build fast.
- It inlines Ivy's packages for Vitest, so their styles compile in tests.

Options passed to `ivy()` go to StyleX's plugin, after Ivy's own. An app on
React Router passes `cssInjectionTarget`, as
[Installation](https://ivy.foster.sh/installation#with-react-router) shows.

Import components by name. An `import * as` from `@dxnter/ui`, or an
`export * from "@dxnter/ui"` in the app, ships the same CSS and JavaScript,
but makes every export used, so the build compiles every module of Ivy and
takes longer.

## Test with Vitest

A test that renders Ivy's components needs the same plugins:

```ts
import { ivy } from "@dxnter/ui/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [ivy()],
  test: { environment: "happy-dom" },
});
```

Without them, the first test fails with "Unexpected 'stylex.defineConsts'
call at runtime".

## Import the CSS and fonts

Once, at the app's root:

```ts
import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
```

`fonts` self-hosts IBM Plex Sans and Geist Mono, and declares fallbacks for
both that take the same room: Arial, Roboto or DejaVu Sans sized to Plex, and
Menlo, Consolas or Courier New sized to Geist Mono, so text does not move
when a face arrives. To have the faces before the first frame, preload their
Latin files from the page's head. The package exports both by path, and
they are the files `fonts` loads, so a preload is not a second download:

```tsx
import plexLatin from "@dxnter/ui/fonts/ibm-plex-sans-latin.woff2?url";
import monoLatin from "@dxnter/ui/fonts/geist-mono-latin.woff2?url";

// In the document's <head>; crossOrigin is required for a font preload.
<link rel="preload" href={plexLatin} as="font" type="font/woff2" crossOrigin="" />
<link rel="preload" href={monoLatin} as="font" type="font/woff2" crossOrigin="" />
```

`?url` asks Vite for the file's URL; another bundler has its own way to
import an asset as a URL. Preload Geist Mono only on pages that show code.
`tokens.css` defines the tokens as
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
