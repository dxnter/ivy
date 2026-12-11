# Toast durations and layering

A toast leaves after **5 seconds**, or **10 seconds** when it holds an action.
Both pause while the pointer is over the stack, while focus is in it, and while
the window is in the background. A caller can set its own `timeout`, and `0`
keeps a toast until it is dismissed, but no toast is ever left without a way to
dismiss it: every toast has a close button and swipes away.

Toasts sit **above every modal layer**, and the stack **moves out of the way**
of the footer of an open dialog or sheet instead of covering it. Over a bottom
sheet on a phone, it keeps off the **whole sheet**: above its top edge, or at
the top of the screen when the sheet stands too tall.

## Durations

A toast with an action used to stay until dismissed, so an undo could not be
missed. In practice it piled up behind the work that followed and had to be
closed by hand. Material gives toasts 4 to 10 seconds; Sonner and Spectrum keep
action toasts on screen longer than plain ones but still time them out. Ten
seconds is twice the plain duration. That is enough to read a short sentence
and reach the button, and since the timer pauses on hover and focus, someone
moving toward the action does not lose it.

Persistence is opt-in (`timeout: 0`) for the rare toast that reports something
the user must act on. A message that cannot be lost belongs on the page, or in
an alert dialog, not in a toast.

## Layering

The stack is drawn at z-index 60, above dialogs and sheets at 50. A toast
confirms what the user just did, often from inside a dialog, so it must not
hide behind the dialog that raised it. This matches React Aria's toasts in the
top layer and Atlassian's flags above modals. Base UI's modal focus trap leaves
`aria-live` regions reachable, so a screen reader still hears the toast, and F6
moves focus into the stack.

Escape inside the stack closes a toast and stops there. Otherwise a dialog
behind it, which listens on the document, would close too.

A toast raised while an element is in fullscreen goes into that element, since
everything outside it is hidden.

## Keeping clear

An open dialog, alert dialog or sheet reports where its popup and footer are.
When the stack would cover the footer, it moves:

1. **Sideways**, to the nearest side of the popup where it fits with its usual
   margin. On a desktop, the stack slides left of a right sheet.
2. **Up**, to sit above the footer, when no side fits, as over a bottom sheet
   centered on a wide screen.

The overlay measures layout values (offsets, not transformed rectangles), so a
sheet sliding in or being dragged does not make the stack chase it. A closing
overlay stops counting as soon as it starts to close. Only the topmost open
overlay counts.

A bar that floats at the bottom of the page, such as a phone tab bar, can ask
for the same treatment through `useToastClearance()`.

### Over a phone's bottom sheet

Rising only above the footer put the stack over the bottom sheet's body on a
phone, where it covered a warning inside the sheet. While a sheet is drawn
from the bottom on a phone, under 640px, the stack keeps clear of all of it,
footer or none:

1. **Above the sheet's top edge**, its usual margin clear of it, when the
   front toast's height and margin fit there below the top safe area and the
   same margin under it.
2. **Docked at the top of the screen**, that margin under the safe-area inset,
   when the sheet stands nearly full height and leaves no such room. It then
   covers only the top of the sheet, its handle and title, and never the
   status bar.

The stack moves with the same 400ms ease as it does beside a sheet, and at
once under reduced motion. Side sheets and every overlay on a wider screen
keep clearing the footer alone. The stack reads the top inset from its own
`scroll-padding-top`, set to `env(safe-area-inset-top)`, as script cannot
read `env()` directly.

This replaces clearing every toast when a sheet opens. That workaround lost the
undo the user had just been offered.

## Phones

Under 640px, a right sheet comes up from the bottom instead, with a grab
handle. It follows the finger, closes on a flick or on a drag past half its
height, and springs back otherwise. A list inside scrolls first; only a drag
that starts with the list at its top moves the sheet. The sheet rides above
the on-screen keyboard and keeps clear of the notch and home indicator. Toasts
swipe away down or to either side, never up.

A `Dialog` comes up the same way on a phone: under 640px it is drawn as a
bottom sheet, with the handle, the drag to close and the media slot, as phone
apps show details. An `AlertDialog` stays centered, because a confirmation
should stop the person where they are rather than slide in like a panel.

## Consequences

- No toast stays forever unless its caller asks for it, and none lacks a close
  button.
- No z-index token yet: there are two layers, and the tokens file is
  generated. A third layer would need one.
- An overlay that adds a footer gets clearance by attaching the refs from
  `useKeepClear`; a new kind of floating bar uses `useToastClearance`. One
  that comes up from the bottom on a phone passes `whole` to keep toasts off
  its body too, as `Sheet` does.
- A `Dialog` drawn as a bottom sheet on a phone is a `Sheet`, so toasts keep
  off its body in the same way.
