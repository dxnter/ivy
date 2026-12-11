# Charts are an optional package

Charts ship as `@dxnter/charts`, separate from `@dxnter/ui`, and take every
color, font and size from the ui tokens. Apps without charts do not install
it.

Charts are a large part of several apps and need first-class design, but they
bring a heavy dependency that most screens never use.

## Consequences

- The data palette is a ui token, so badges, legends and series share one
  color.
- `@dxnter/charts` declares `@dxnter/ui` as a peer dependency and releases with
  it.
