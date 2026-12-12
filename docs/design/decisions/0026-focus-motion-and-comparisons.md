# Focus, motion and comparisons

## A ring must remain visible after selection

A keyboard user can move focus to a selected row, across a hovered surface
or into a dialog. The old canvas target left the orange ring below 3:1 on
selected rows in both themes. The selected surface is the hardest of the
six neutral surfaces in each theme. Solve against it with a 3.2:1 target,
then check the rounded colors against every surface. Keep the two-pixel
outline and clearance from [decision 0009](0009-focus-ring.md).

On touch screens adjacent actions take separate 44 px slots. Padding a
small hit area into its neighbor made it possible to open a picker when
trying to clear it. Desktop controls keep their smaller dimensions.

## A transition must not hide the next keyboard target

Color changes and exits use 100 ms, entrances 160 ms, and panels 240 ms.
A drag follows the finger immediately. Release still takes velocity into
account. Keyboard focus can move before an entrance would finish, so a
focused popup settles immediately. Reduced motion sets all three durations
to zero and stops spinning indicators. Busy state and labels remain.

## Group readings that answer one question

A group uses one outline, dividers and a shared period. Independent cards
keep their own frames. At narrow widths a group reflows by its own width.
Changes use a signed value. An arrow describes direction and an explicit
sentiment describes whether that change is desirable. Only the caller
knows whether a shorter duration or a larger count is an improvement.

A calendar has a date axis. A heatmap has two ordered categories. Both
keep a solid cell for an observed zero and hatch a missing reading. A
histogram needs the original samples because a target can split a bin.
The rightmost edge belongs to the last bin. A target counts only readings
strictly above it.

Charts use the same values for inspection and the table. A timed event can
occur between samples. Put it at its actual time and leave the reading
missing. A previous reading may be paired within half a gap. A spread
requires an exact timestamp. These rules extend
[decision 0016](0016-charts.md).
