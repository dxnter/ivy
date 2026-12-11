# Icons

Ivy ships its own icon set and one `Icon` component that draws it and an app's
own glyphs. The set is 227 glyphs taken from Lucide, the library every app
already uses, curated to what the apps reach for. Each is its own export from
`@dxnter/ui/icons`, named after Lucide's name (`trash-2` is `iconTrash2`).

## Why

The audit (`docs/audit/findings.md`, Icons) found the same pieces rewritten in
every app: an `Icon` wrapper with size, tone, label, spin and mirroring, a tile
for a service's mark, and a spinner. The glyphs themselves were rarely custom.
Ivy owns the wrapper and the tile, and keeps Lucide's geometry rather than
redrawing it, so the set is consistent and an app moves over by renaming.

Each icon is a plain object exported on its own, not a name looked up at
render time. A bundler keeps only the icons an app imports: two icons add under
half a kilobyte, where looking icons up by name would ship the whole set, about
13 KB compressed, to every app. Code here is written by agents, so the
autocomplete a string name offers is not worth that cost.

## How it draws

- One 24px grid, round caps and joins, no fill, `currentColor`.
- Five sizes: xs 12, sm 14, md 16, lg 20, xl 24, or any size in pixels.
- The stroke is set in pixels for the size rather than scaled with it:
  `0.5 + size / 16`, so 1.25px at 12, 1.5 at 16 and 2 at 24, held between 1
  and 2.5. **Regular** is the default weight, chosen on the workbench's Sizes
  and weights section; light and bold scale it by three quarters and four
  thirds.
- An icon is decorative and hidden from assistive technology unless it has a
  `label`.
- Glyphs that point along the reading direction mirror in right-to-left text
  through `--ivy-dir`, which `tokens.css` sets from the `dir` attribute.

## Consequences

- Components take an icon as a definition (`icon={iconDownload}`) and draw it
  at their own size; an element still passes through as it is.
- An app's own glyph, or a brand's real logo, goes through `defineIcon` and
  gets the same sizes, weights, tones and labeling.
- Sparkles, wands and brand logos stay out of the set.
- A glyph is added by listing it in `packages/ui/scripts/icons.ts` and running
  `pnpm --filter @dxnter/ui icons`; Lucide is a devDependency only.
