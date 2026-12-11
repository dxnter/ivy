# Segmented control and segmented tabs

A row of options on a sunken track, with the chosen one raised, is two
components in Ivy. `SegmentedControl` chooses a value: a period, a kind of
item, a unit, a day. It is a radio group. `Tabs` with `variant="segmented"`
switches between views that each have their own panel. It is a tab list. Both
draw from the same styles in `packages/ui/src/segmented.ts`, so they look the
same and differ only in what they mean.

## Why both

A tab list without panels is an accessibility error. A screen reader announces
"tab, 1 of 3" and the user expects a panel to follow; a filter that only
changes a list has none. Using segmented tabs for every row of options would
put that error in each filter bar, which is where most of these rows live.

A radio group has the opposite problem for views. It does not tie a choice to
the panel it shows, so the panel loses its name and the link back to its tab,
and Tab moves into the panel the same way it moves to any other control.

So the choice follows the content, not the look:

- The options change a value that something else reads (a list, a chart, a
  setting): `SegmentedControl`. Tab reaches the chosen option, the arrow keys
  move the choice, and it joins a form through `name`.
- Each option shows its own panel of content: `Tabs` with `variant="segmented"`.
  The arrow keys move between tabs, and each panel is named by its tab.

## Consequences

- `SegmentedControl` takes a `label` for the group, two to seven options, and
  icon-only options named with `aria-label`. More options, or longer labels,
  want a select.
- The two share sizes (sm, md and lg, the heights of the controls beside them)
  and the track, thumb and stroke styles. A change to the look is made once, in
  `segmented.ts`.
- The thumb slides between options in both. It is measured from the chosen
  option, so labels of different widths work, and a stretched control fits
  seven short labels across a phone.
- Segmented tabs stay for view switching. Existing uses that only filter a
  list should move to `SegmentedControl`.
