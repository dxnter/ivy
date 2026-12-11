# Chips, empty states and touch

Four choices made while adding chips, Rail labels, EmptyState and
DescriptionList, and one rule for touch that every component in that work
follows.

## Four chips on one pill

Chip (a toggle in a ChipGroup), LinkChip, RemovableChip and MenuChip share one
look: the same heights, padding, border and the same "set" fill. They differ
in what they are to a screen reader and the keyboard. A toggle is a pressed
button in a group with arrow keys. A link is a link. A removable chip is a
label, optionally a button, plus a remove button named "Remove {label}".
A menu chip is a menu button. Material splits chips the same way
(filter, assist, input); one component with flags (MUI's `Chip` with
`onDelete` and `component`) mixes roles that need different semantics.

- **ChipList** holds link and removable chips as a `ul`, and owns what a
  removal does to focus: it moves to the same control on the chip that takes
  the removed one's place, or the one before, or `finalFocus` once the list is
  empty. Focus moves only while it was lost with the chip, so a removal that
  lands later leaves focus where the person has since put it.
- **MenuChip composes with Menu** as its trigger rather than taking options
  itself, so a filter can use radio items, checkbox items, groups or a
  submenu without the chip growing a second menu API. The caller passes
  `active` when the value differs from the default; the chip cannot know the
  default.
- **LinkChip takes `render`** as Base UI's components do, an element or a
  function. The function form accepts the same `renderLink` an app gives
  AppShell, so one router adapter serves both.

## EmptyState replaces content; Callout sits beside it

EmptyState stands in the space content would fill: nothing yet, no results,
or content that could not load. It draws no box of its own, so it sits in a
page, a card, a list or a table cell at `lg`, `md` or `sm`. Callout is a
message about content that is still on screen. A load failure that leaves
nothing to show is an EmptyState in the danger tone with Try again, not a
separate error-state component: the anatomy (mark, title, sentence, action)
is the same, and two components would drift. Its title is an `h2` by
default and `p` where a heading would break the outline, such as a table
cell.

## Avatar takes a portrait shape

A 2:3 portrait is still a person at a glance with initials while the photo
loads or fails, which is all Avatar does. `size` stays the width, so a
portrait lines up with circles of the same size in a row of credits. Its
corners grow more slowly than a square's, up to a card's radius.

## Rail controls are named and exposed

Rail's previous and next buttons were hidden from assistive technology.
They are now in the accessibility tree, still out of the tab order, and named
after the rail ("Next in Recently added"). A page of rails otherwise has many
buttons with one name, and voice control cannot reach a hidden one.
`previousLabel` and `nextLabel` override the names.

## Touch answers like a native app

- **Hover only for a fine pointer.** Every hover style sits behind
  `(hover: hover) and (pointer: fine)`: touch fakes `:hover` on a tap and
  keeps it until the next tap elsewhere. Touch answers on press with
  `:active` instead.
- **44px targets.** A chip is 36px tall to a touch, and an invisible target
  reaches 4px past its border on each side, meeting its neighbor's in the
  middle of the 8px gap. A removable chip's remove button is a real 44px
  square to a touch, overhanging the pill, with a 24px circle drawn inside,
  so the target is never a sliver. `touch-action: manipulation` on every
  chip. Drawing chips at 44px on touch was considered and declined: a row of
  them would lose most of its density, and the targets already reach 44px.
- **Interface text does not select or drag out.** Chips and rail captions
  set `user-select: none`; link chips are `draggable={false}` with
  `-webkit-user-drag: none`; scrolling rows cancel `dragstart`, so a held
  finger on iOS never lifts a link out as a ghost.
- **Sideways scrollers stay native to a finger.** Touch keeps the browser's
  own scrolling and momentum, and nothing sets a `touch-action` that would
  stop a vertical swipe from scrolling the page. A mouse drags them
  (`drag-scroll.ts`): 6px makes a press a drag, the release is not a click,
  and a flick glides to a stop, or with snapping settles on the nearest item.
  Reduced motion stops where the mouse lets go. Edge fades are masks, so they
  never stand between a finger and a chip. A chip row does not snap; a rail
  keeps mandatory snapping. Rail's arrows show for a fine pointer only.

## Consequences

- New chips take a role from the four above; a fifth kind needs a reason
  the four cannot serve.
- Apps drop their own empty and error panels for EmptyState, and their own
  label and value rows for DescriptionList.
- The press, long-press and navigation transitions belong to the shared press
  primitive; these components keep their touch handling local and use no
  long-press.
