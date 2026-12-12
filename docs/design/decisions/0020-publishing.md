# Publishing

`@dxnter/ui`, `@dxnter/charts` and `@dxnter/config` are published to npm from
GitHub Actions, with npm's trusted publishing and provenance, under one shared
version. `@dxnter/foundations` and the site stay private.

## The app compiles Ivy's StyleX

Each package compiles with TypeScript to `dist/`: JavaScript with declarations
beside it, and every `stylex.create` and `defineVars` call left as it is. The
app's own StyleX compiler builds Ivy's styles and its own into one stylesheet,
with one set of token hashes, so an app's styles on `tokens.stylex` and Ivy's
components resolve to the same variables. A prebuilt stylesheet would ship a
second copy of every shared atomic class and fix the hashes at Ivy's build.

- Source imports name their `.ts` and `.tsx` files, and the build rewrites
  them to `.js`, so the published files resolve without a bundler guessing
  extensions. Oxlint's `import/extensions` keeps the source that way.
- `exports` point at `src/` and `publishConfig.exports` at `dist/`. The
  workspace, the site and the tests run from source with no build step;
  `pnpm publish` swaps in `dist/` and rewrites `workspace:` ranges.
- `package.json` is exported. StyleX's bundler plugin finds packages that
  peer on StyleX by reading their manifests, and keeps them out of Vite's
  dependency pre-bundling so their styles compile.
- Base UI is imported from its package root, so an app pre-bundles all of it
  for its dev server with one `optimizeDeps.include` entry.

The bundler settings are a few lines in each package's README rather than a
helper such as `@dxnter/ui/vite`. A helper earns its place when a second
bundler, or a change to those settings, has to reach every app.

## One version, set by hand, published by CI

- Changesets versions the three packages as one fixed group: an app runs
  "Ivy 0.4", not three numbers that drift apart. Before 1.0 any minor may
  break.
- Versions are cut locally (`pnpm changeset version`) and committed like any
  other change. `main` accepts only signed commits, so a bot opening version
  pull requests does not fit.
- CI's `release` job runs after the checks on every push to `main` and
  publishes each package whose version is not on npm yet. Any other push
  publishes nothing.
- The shared version gets one tag, `v<version>`, and one GitHub Release whose
  notes join the three changelog sections for it. CI makes both the first
  time a version reaches `main`.
- Peers: StyleX `^0.19.2`, since a 0.x minor can change compiled output;
  React `^19.3.1`; charts on `@dxnter/ui` by caret, the same release line.

## A mirror on GitHub Packages

npm sets a registry per scope, not per package. An app that installs private
`@dxnter` packages from GitHub Packages therefore routes the whole scope there,
Ivy included. After publishing to npm, the `release` job publishes each
version to GitHub Packages as well, with the workflow's own token. npm stays
the source: provenance and trusted publishing apply there, and the mirror
carries the same files.

## Consequences

- A release is: `pnpm changeset` as changes land, `pnpm changeset version`,
  commit, push.
- The first version went out with a short-lived token, because npm only lets
  a trusted publisher be set for a package that exists. Every later version
  publishes through trusted publishing alone.
- A Next app still needs the settings in the notes' Distribution section.
- An app that routes `@dxnter` to GitHub Packages needs a token with
  `read:packages`; one that installs from npm needs nothing.
