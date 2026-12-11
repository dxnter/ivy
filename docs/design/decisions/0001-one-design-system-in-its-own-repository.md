# One design system, in its own repository

Every app builds its interface from Ivy, published as packages, instead of
copying a UI kit into its own source. Ivy lives in its own repository rather
than inside any one app's, and every app consumes it the same way.

The copies drift: each app applies the same patches by hand, and fixes made in
one never reach the others. A separate repository gives the design system its
own documentation site, its own releases and a clean boundary between what is
shared and what belongs to one app.

## Consequences

- Changes an app needs from the kit now go through an Ivy release. While a
  feature is in progress, the app links the local checkout.
- Tokens and components that only one app uses stay in that app.
- The packages are published publicly to npm under `@dxnter`, so installing
  them needs no credentials. The repository is public; the apps that consume
  it stay private. See
  [0005](0005-fixtures-only.md).
