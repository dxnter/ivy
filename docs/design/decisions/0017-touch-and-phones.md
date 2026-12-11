# Touch and phones

Ivy owns the behavior that makes a web app feel native on a phone: the press
model, the long press, the phone tab bar, moving between pages, and the
document's defaults when the app is installed. Each behavior, with the problem
it fixes and how to check it, is listed in [touch.md](../touch.md); this record
keeps the choices and what was turned down.

## Press model

Hover applies only under `(hover: hover) and (pointer: fine)`, shared as
`media.hover` from `media.stylex.ts`, and every control that tints on hover
tints the same on `:active`. A phone otherwise keeps a fake hover on the last
element tapped, and a hover-only tint gives a tap no answer at all.

Document defaults live in `base.css`, in its own cascade layer, so an app's
rules win without a fight over specificity: body text in Ivy's face and
color on the canvas, no tap flash, `touch-action:
manipulation` on interactive elements, interface text that does not select,
images that do not drag, and no link preview or callout under a finger.

Turning selection off for the body is the strongest of these. It is what
makes a held press feel like an app rather than a document, and the cost is
that a value people copy needs a copy button or `user-select: text`. Fields,
editable regions and code still select.

## Long press

`useLongPress` is a hook that returns handlers, not a component: a press
belongs on whatever element is already there, a card, a row or a tile.
`ContextMenu` puts it to its main use, a menu of actions built on Ivy's Menu.

Base UI's own ContextMenu was tried first. It opens on a right click and a
long press, but anchors the menu at the touch point under the finger, does not
stop the click the lift makes from opening what was held, and offers no
visible button for a mouse and the keyboard. Ivy's opens beside a trigger
button the content carries, or beside the content, and from a right click at
the pointer.

The rules that took several fixes to get right:

- Touch only by default; a mouse has a right click.
- 500ms, cancelled past 10px of movement, a second finger or a scroll.
- The click the lift makes is swallowed wherever it lands, with the mouse
  events a browser makes up for it, and nothing else: a new press anywhere
  ends the swallowing. A time window alone ate the first tap on a menu item.
- The menu takes no touch while the finger that opened it is down, and opens
  with no item highlighted.
- A vibration through `navigator.vibrate` where it exists. iOS has none, and
  the workarounds (a hidden switch input's haptic) are left out as fragile.

## Phone tab bar

On a phone, `AppShell` with `phoneNav="tabs"` draws `TabBar`: a glass capsule
floating above the home indicator, padded by the safe-area insets. One item
may be marked `apart` and sits beside the capsule as a round glass button,
replacing the `phoneAction` slot, which mixed an action into navigation.

Holding a tab or sliding along the bar raises a lens that follows the finger
on springs and opens the tab it is released over. The spring constants are
the ones tuned on a device; the lens now measures tabs by their layout rather
than their box on screen, so it is right while the capsule swells, and
releasing over the tab already open opens nothing.

The glass is a blur behind a translucent canvas tint with white rims, one
recipe for light and dark. A named view transition element is a backdrop
root, so glass inside a named bar would blur nothing: the capsule and the
apart button are named separately, and only while no page covers the shell.

## Moving between pages

Ivy has no router, so it gives an app `startNavigation(direction, update)`.
It starts a view transition with the type `ivy-push` or `ivy-pop`, which
`base.css` animates as a slide: 260ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`, the
page beneath drifting back by a third and dimming, as iOS does.

`document.startViewTransition` with `flushSync` was chosen over React 19.3's
`<ViewTransition>`, because it works with any router or none. Neither keeps
the tap: the browser runs a transition's update a frame later, after
picturing the current page, so focus the new page moves does not raise iOS's
keyboard, and media it starts may not play sound. A page that needs the tap
is asked for with `immediate`, which commits the update synchronously inside
the tap and changes the page without a slide. The CSS is keyed on the transition types, so a
router or React that starts a transition with `addTransitionType("ivy-push")`
gets the same slide.

A step back the browser has already drawn, as Safari's edge swipe does,
reports `hasUAVisualTransition` and changes the page at once. Reduced motion
skips the animation.

A page pushed over the shell is rendered by `StackPage` as the document's own
scroller, not a scrolling box over the shell. The system's gestures keep
working on it: a tap on the status bar scrolls it to the top, Safari's toolbar
collapses, and it bounces. The shell beneath is pinned at its scroll position,
inert and hidden, and restored before the next frame on the way back.

A pushed page covers the tab bar, as a navigation stack does on iOS: the page
is a step into one place, and Back leads out of it. Keeping the bar on pushed
pages was considered and declined.

## Installed app

Under `display-mode: standalone`, the document does not pinch or double-tap
zoom and does not scroll sideways; iOS's gesture events are cancelled too,
since it ignores the viewport's zoom settings. A browser tab keeps zoom. The
`theme-color` meta follows the shell's canvas, and `whenScreenReady` lets an
app wait for the status bar's inset before its first frame.

## Consequences

- An app imports `@dxnter/ui/base.css` after the tokens, sets
  `viewport-fit=cover` and its iOS meta tags, and wraps its page changes in
  `startNavigation`. touch.md lists the rest.
- New components gate hover with `media.hover` and show presses with
  `:active`.
- Anything placed on a card that should open its actions uses `ContextMenu`,
  never a bare `contextmenu` listener or a timer.
- The tab bar's look is fixed by Ivy; an app chooses its items, their counts
  and the one set apart.
