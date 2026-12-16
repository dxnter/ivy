# Ivy names the components and the rules

Ivy is the components, the tokens, the charts and the presets that enforce
them, taken together. This replaces the line in
[0023](0023-ivy-and-the-dxnter-scope.md) that kept Ivy to the design system
alone and treated `@dxnter/config` as a neighbor that happened to share its
repository.

Ivy exists because written conventions were followed only some of the time,
and a check that fails is followed every time. The components give an app
the right parts; the `recommended` preset is what keeps the app's own code
on them. Described apart, the components read as one more React library and
the preset as one more lint config. Ivy is described as both: a React design
system and the lint rules that enforce it.

## What does not change

No package, rule or file is renamed. `@dxnter` stays the npm scope, since it
names the owner, as 0023 says. Rules that hold only with Ivy's tokens and
components stay under `ivy/`; rules that hold in any repository stay under
`dxnter/` and in `base`, which still works without Ivy.

## Consequences

- The README, the documentation's introduction and the package descriptions
  lead with the components and the rules together, in one sentence used in
  each.
- The documentation's Config section is called Rules and sits beside
  Components. Its pages keep their addresses under `/config`, since every
  published rule links to them.
- A new app starts from one page that sets up `@dxnter/ui` and
  `@dxnter/config` together, with a prompt an agent can follow from there.
