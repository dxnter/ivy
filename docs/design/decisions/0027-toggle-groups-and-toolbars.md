# Toggle groups and toolbars

Three components let a person turn options on in a row: `SegmentedControl`,
`ToggleGroup` and `ChipGroup`. They differ in what the row holds and in what
the arrow keys do, so the choice follows the content, as in
[0012](0012-segmented-control-and-segmented-tabs.md).

- Exactly one of a few values, always one chosen, standing on its own, such
  as a period or a layout: `SegmentedControl`. It is a radio group, so the
  arrow keys move the choice.
- Options that can all be off, or several on at once, usually inside a
  `Toolbar`, such as bold, italic and underline: `ToggleGroup`. Each toggle
  is a pressed button, so the arrow keys move focus and change nothing.
- A filter or category among a short list of words, drawn as pills in a row
  of content: `ChipGroup` ([0013](0013-chips-empty-states-and-touch.md)).

## Why

Inside a toolbar the arrow keys move between items. A radio group there would
change its value as the person passes through it, so alignment in a
formatting toolbar is a single `ToggleGroup` with `required`, not a
`SegmentedControl`, even though one value is always chosen. Outside a
toolbar the same choice is a `SegmentedControl`.

A toggle is drawn as a ghost IconButton, so it sits beside icon buttons in a
toolbar at their exact size. When on, it takes the selected surface, a
stroke around its edge and the primary text, so it reads as on by its
outline and not by color alone. A chip is a pill with its own heights and a
filled "set" look, which reads as a filter, not a tool.

## Consequences

- Button, IconButton, Toggle and ToggleGroup join a `Toolbar` on their own,
  through Base UI's `Toolbar.Button` and its `render` prop, so a toolbar is
  written with the same components as any other row. Popovers, dialogs and
  sheets end the toolbar at their popup, so the controls inside keep their
  own tab order.
- A disabled item leaves the toolbar's arrow-key path, as a disabled button
  leaves the tab order elsewhere.
- A horizontal toolbar stays one line and scrolls sideways when it does not
  fit, as a scrolling chip row does, rather than wrapping.
