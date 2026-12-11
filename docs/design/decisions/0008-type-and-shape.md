# Type and shape

Chosen by looking at the candidates side by side on the workbench's type page,
in light and dark.

| Choice  | Pick       | Values                                                  |
| ------- | ---------- | ------------------------------------------------------- |
| Face    | Inter      | variable, with optical sizes; weights 400, 500 and 600  |
| Mono    | Geist Mono | variable                                                |
| Ramp    | Balanced   | 12/16, 13/18, 14/20, 16/24, 16/24, 22/28, 28/36         |
| Density | Regular    | controls 28, 32 and 36px; table rows 36px               |
| Radius  | Soft       | controls 6px, cards 10px, frames 12px; badges are pills |
| Space   | (fixed)    | 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64          |

The ramp's roles, in order: caption, small, body, reading, title, heading and
display.

## Why

- **Inter.** The most legible of the four at 13 and 14px, with tabular figures
  that align cleanly and optical sizes that tighten headings. Geist had more
  character but narrower figures; Space Grotesk's tabular 1 carries a foot that
  looks wrong in columns of amounts, and it reads poorly in dense tables; the
  system face changes with the operating system.
- **Geist Mono.** It sits well beside Inter and has no programming ligatures.
  JetBrains Mono turns `!=` and `=>` into single glyphs, which misrepresents
  what someone would type.
- **Balanced.** Enough step between body, card titles, page headings and
  headline numbers without the larger sizes shouting.
- **Regular.** 28 to 32px controls fix the audit's 44px-everywhere finding
  while leaving rows room to breathe.
- **Soft.** The middle of the three; nothing about the interface asked for
  sharper or rounder.

## Consequences

- `@dxnter/ui/fonts` self-hosts Inter and Geist Mono. An app imports it once,
  beside `@dxnter/ui/tokens.css`; nothing loads from a font CDN.
- On coarse pointers every control height becomes 44px. Table rows keep their
  height, since a row is not necessarily a touch target.
- StyleX components read the values through `font`, `text`, `size`, `radius`
  and `space` in `@dxnter/ui/tokens.stylex`, next to `color`.
- A card nested in a frame takes the frame's radius minus the padding between
  them, so the gap stays even.
