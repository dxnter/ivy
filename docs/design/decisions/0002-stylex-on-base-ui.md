# StyleX on Base UI

Ivy styles components with StyleX on Base UI primitives, as the kit it
replaces does, rather than moving to Tailwind or to Radix.

StyleX's typed tokens turn "tokens only, no literal values" into a build error
rather than a review comment, which matters most when agents write the screens.
Every app on the kit already uses StyleX. Base UI provides behavior and
accessibility without imposing a look.

## Consequences

- Each consuming app runs the StyleX compiler. The package supplies the Next and
  Vite settings as helpers so apps do not hand-maintain them.
- The one app on Tailwind and Radix today is rewritten on Ivy.
- Revisit only if StyleX's per-app cost (the Babel step in Next) keeps costing
  real time.
