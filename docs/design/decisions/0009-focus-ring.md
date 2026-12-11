# Focus ring

Every focusable control shows the same ring for keyboard focus: a 2px solid
outline in `--ivy-focus`, 2px clear of the control. It appears on
`:focus-visible` only, so a mouse click on a button shows nothing, while a text
input shows it whenever it has focus, as browsers treat typing as keyboard
use. Components share it as `focus.ring` in `packages/ui/src/focus.ts`, and an
app draws it on its own focusable elements as `focusRing` from `@dxnter/ui`.

## Why not the halo

The notes proposed a 1px stroke in the focus color inside a 2px translucent
halo. Two problems decided against it:

- The halo is a box-shadow, and box-shadows disappear in forced-colors mode
  (Windows high contrast). An outline is kept and recolored by the system.
- A translucent halo cannot meet the 3:1 contrast a focus indicator needs
  against the page. The solid `--ivy-focus` color is solved to 3.2:1 against
  the canvas in both themes.

## Consequences

- Controls never set `outline: none` without putting `focus.ring` back.
- The 2px offset needs room: a control inside a scrolling or clipping
  container keeps at least 4px of padding around it so the ring is not cut
  off.
