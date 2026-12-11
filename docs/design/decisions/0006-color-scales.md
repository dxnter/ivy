# Color scales

Chosen by looking at the candidates side by side in `apps/site`, in light and
dark. Each scale has 12 steps in OKLCH, clamped to sRGB. Steps that carry text
or strokes are solved for contrast rather than picked by hand.

| Scale   | Choice             | OKLCH                                        |
| ------- | ------------------ | -------------------------------------------- |
| Neutral | Cool               | hue 255, chroma 0.01                         |
| Brand   | Current orange     | hue 47.6, solid at L 0.705, C 0.187          |
| Status  | Yellow and crimson | warning 95, danger 14, success 152, info 252 |
| Data    | Brand reserved     | hues 252, 168, 305, 205, 95, 345             |

## Why

- **Cool neutral.** A slight blue keeps grays crisp next to orange. A warm
  neutral pulls toward the brand and looks muddy beside it.
- **Current orange.** It keeps the orange the apps and the personal site already
  use. The cost is that white text reaches only about 3:1 on it, so the primary
  button carries dark ink (neutral step 12) instead of white. The Deep option
  kept white text but read as burnt.
- **Yellow and crimson.** Their solids sit about ΔE 31 to 32 (CIEDE2000) from the
  orange; amber and red sat at 19 to 22, close enough for a warning to read as
  the brand.
- **Brand reserved.** Charts start with blue and never use the orange, so orange
  keeps meaning "this is the action".

## Consequences

- Text on the orange solid is dark in both themes. Components never assume
  white on the accent; they use `accent-on-solid`.
- Every semantic pairing has a contrast test: 4.5:1 for text and 3:1 for strokes
  and focus. A change to a scale that breaks one fails the build.
