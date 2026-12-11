# The mark

Ivy's mark is two leaf tiles climbing a diagonal, tip to base. A leaf tile is a
square with its top-left and bottom-right corners rounded, so it points up and
to the right; the small tile's tip touches the large tile's base. The
wordmark is a lowercase "ivy" drawn as outlines, and the dot of its i is the
same leaf tile. The files and the rules for using them are in
[`brand/`](../../../brand).

## Why

Six marks were drawn and compared in light and dark, from 48 down to 16
pixels: two leaves opening into a V, a lowercase i whose dot is a leaf, a leaf
tile with a vein cut in, two climbing tiles, three climbing tiles, and a disc
with a leaf cut from it. Climb was chosen.

- **One shape, repeated.** The mark is one leaf tile at two sizes, so it is
  simple to recognize and has nothing to tidy away.
- **It says what Ivy is.** A small piece growing into a larger one reads as
  a plant climbing and as a system built up from parts, without drawing a leaf
  literally.
- **It holds at 16 pixels.** Both tiles are solid, with no cut or thin line to
  close up when small.

Three tiles told the package story better but blurred below 24 pixels. The
lowercase i read as an accent mark when small.

## How it is drawn

- **Grid.** A 32-unit grid. The small tile is 10 units, the large 18, and
  every straight edge sits on an even unit, so the mark lands on whole pixels
  at 16 and 32.
- **Corners.** Each rounded corner is 0.7 of the tile's side, drawn as a cubic
  curve with short handles rather than a circular arc. The curve leaves the
  straight edge gradually, which reads as smoother than an arc at large sizes.
- **Wordmark.** Stems and diagonals are drawn to match in weight, the v's
  point is cut flat and the y's tail is cut square. In the logo the mark runs
  from the top of the i's dot to the baseline.
- **Color.** The mark is `--ivy-accent-solid` in both themes; the wordmark is
  `--ivy-text-primary`. On an orange tile the mark is dark, as text on the
  accent is.

## Consequences

- The mark is flat: no gradients, extrusion or effects.
- An app keeps its own mark. Ivy's mark stands for the design system, in its
  README, documentation and packages.
- The wordmark is never set in a font. Use the files.
