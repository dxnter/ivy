# Elevation

Three levels stand off the page, each a shadow token set per theme:
`--ivy-shadow-raised` for a card lifted while dragged, `--ivy-shadow-overlay`
for menus, select lists, popovers and tooltips, and `--ivy-shadow-modal` for
dialogs. `--ivy-scrim` dims the page behind a dialog. They come from the
**Soft** candidate in `@dxnter/foundations`: two or three faint layers that spread
wider as the level rises. Components use them through the `shadow` StyleX group
and `color.scrim`.

## How it was chosen

Four candidates were rendered on the workbench's Elevation page in light and
dark: Flat (overlays rely on their border and surface alone), Crisp (tight
shadows close to the edge), Soft, and Deep (heavy shadows that fall further, as
desktop apps draw them). Soft lifts a menu clearly off the page without the
weight of Deep, and suits the quiet surfaces chosen in 0006.

## Light and dark

Light shadows are tinted with the neutral's hue, so they read as the same
material as the surfaces. Dark shadows are black and several times stronger,
since a near-black page leaves a shadow little to darken; in dark the lighter
overlay surface does most of the separating, and every level keeps its border.

## Consequences

- No component writes a box-shadow value of its own; it names a level.
- Cards at rest stay flat, with a border. `raised` is for something in motion
  or picked up, not for decoration.
- A new level needs a new decision. Three cover cards, popups and dialogs.
