---
"@dxnter/ui": patch
---

An app built with `ivy()` from `@dxnter/ui/vite` now ships only the styles of the components it renders, whatever its import style. StyleX's plugin wrote the styles of every module it compiled, including modules tree shaking removed, so an app that used `import * as` from `@dxnter/ui` or `export * from "@dxnter/ui"` shipped the CSS of every component, and every app shipped some styles of modules its components import but do not use. The helper now keeps only the rules of modules whose code is in the bundle, plus every `.stylex.*` file, and only those of the build writing them when one process runs several builds, such as React Router's client and server builds. A Button app's CSS drops from 7.3 to 6.8 KiB gzipped, and from 22.5 to 6.8 KiB with a namespace import. Nothing changes in development.
