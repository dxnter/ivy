# Ivy and the @dxnter scope

Ivy names the design system: tokens, components, charts and the rules that
keep an app on them. `@dxnter` is the npm scope for everything the apps share,
and Ivy is its largest part. Code the apps share that is not about the
interface goes under the same scope without becoming part of the design system.

The scope already names the owner rather than Ivy, so it can hold a general
lint preset as easily as a component library. Turning Ivy into the name of a
platform would cost it the one meaning it has, and a scope of its own would
mean republishing every package.

[0028](0028-ivy-names-the-components-and-the-rules.md) widens Ivy to the
components and the rules that enforce them; the scope stays as it is here.

## One scope for every package

The private package that holds the candidates and the color engine is
`@dxnter/foundations`, no longer `@ivy/foundations`. `pnpm publish` writes
workspace dev dependencies into the published manifest, so `@dxnter/ui` showed
a scope that exists nowhere on npm.

## Two lint presets

`@dxnter/config` ships two lint presets, on Oxlint since
[0025](0025-oxlint-and-oxfmt.md):

- **`base`**, for any TypeScript repository.
- **`recommended`**, for apps on `@dxnter/ui`: `base` plus the interface rules
  (`ivy/color-literal`, `ivy/ellipsis`, `ivy/ampersand` and the rest).

A rule goes in `base` when it would catch the same mistake in a repository with
no interface, and in `recommended` otherwise.

## What lives in this repository

A shared package lives here while it can be public under
[0005](0005-fixtures-only.md) and can release on the shared version from
[0020](0020-publishing.md). A package that needs its own release cadence, or
that only makes sense with one app's data, lives in a repository of its own.

Code copied into an app when it starts, such as a template, drifts the way the
copied kits in [0001](0001-one-design-system-in-its-own-repository.md) did.
Whatever has to keep reaching apps after they start belongs in a package that
the copied code imports or extends.

## Consequences

- An app that extends `recommended` changes nothing.
- A repository without Ivy extends `base` from `@dxnter/config/oxlint`.
- `base` releases with the design system's version. When it needs releases of
  its own, it moves into a package of its own.
