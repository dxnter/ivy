---
"@dxnter/ui": patch
---

An app's build names the Latin files of IBM Plex Sans and Geist Mono as it did before 0.21.0, `ibm-plex-sans-latin-wght-normal-<hash>.woff2` and `geist-mono-latin-wght-normal-<hash>.woff2`. In 0.21.0 they could be written as `ibm-plex-sans-latin-<hash>.woff2` and `geist-mono-latin-<hash>.woff2` instead, since the files `@dxnter/ui/fonts` exports for preloading hold the same bytes as @fontsource's and a bundler writes the two once, under the name of the one it meets first. A build step that finds a face by @fontsource's file name, as a preload written before 0.21.0 may, works again. The export paths `@dxnter/ui/fonts/ibm-plex-sans-latin.woff2` and `@dxnter/ui/fonts/geist-mono-latin.woff2` are unchanged.
