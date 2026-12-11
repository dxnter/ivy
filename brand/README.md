# Brand

Ivy's mark is two leaf tiles climbing a diagonal, tip to base: a small one
growing into a large one. The wordmark is a lowercase "ivy" drawn for it, whose
dot is the same leaf tile. The reasons are in
[decision 0022](../docs/design/decisions/0022-the-mark.md).

## Files

| File                                       | Preview                                           | Use                                             |
| ------------------------------------------ | ------------------------------------------------- | ----------------------------------------------- |
| [`logo-light.svg`](logo-light.svg)         | <img src="logo-light.svg" height="32" alt="">     | Mark and wordmark on light backgrounds          |
| [`logo-dark.svg`](logo-dark.svg)           | <img src="logo-dark.svg" height="32" alt="">      | Mark and wordmark on dark backgrounds           |
| [`mark.svg`](mark.svg)                     | <img src="mark.svg" height="32" alt="">           | The mark alone: favicons, avatars, tight spaces |
| [`icon.svg`](icon.svg)                     | <img src="icon.svg" height="32" alt="">           | App icons and social avatars                    |
| [`wordmark-light.svg`](wordmark-light.svg) | <img src="wordmark-light.svg" height="32" alt=""> | The wordmark alone on light backgrounds         |
| [`wordmark-dark.svg`](wordmark-dark.svg)   | <img src="wordmark-dark.svg" height="32" alt="">  | The wordmark alone on dark backgrounds          |

Each file is one outlined path per color, with no fonts, gradients or effects.

## Color

| Role         | Light     | Dark      | Token                   |
| ------------ | --------- | --------- | ----------------------- |
| Mark         | `#f97315` | `#f97315` | `--ivy-accent-solid`    |
| Wordmark     | `#191d21` | `#ffffff` | `--ivy-text-primary`    |
| Mark on tile | `#191d21` | `#191d21` | `--ivy-accent-on-solid` |

The mark is orange in both themes. On an orange surface it turns dark, never
white, as text on the accent does.

## Use

- **Clear space.** Keep the height of the small tile clear on every side of
  the logo.
- **Size.** The mark is drawn on a 32-unit grid with every straight edge on an
  even unit, so it stays sharp at 16 and 32 pixels. Below 24 pixels tall, use
  the mark without the wordmark.
- **Leave it as drawn.** No recoloring beyond the table above, no outlines,
  shadows, gradients or rotation, and no retyping the wordmark in a font.
