# Touch and phones

What Ivy does so a web app feels at home under a finger and installed on a
phone's home screen. Each behavior here was found the hard way in an app
built on the earlier kit: something felt wrong on an iPhone, and a fix made
it feel native. This page keeps the reason with the fix, so nobody undoes it.

Each entry says what the behavior is, the problem it fixes, how to check it,
and where it lives in Ivy. The choices are recorded in
[0017](decisions/0017-touch-and-phones.md). Checks marked **device** need an
iPhone; the rest can be seen in a desktop browser's phone emulation with
touch on, as `apps/site`'s `/phone` page does.

An app opts in with three things: `@dxnter/ui/base.css` after the tokens,
`AppShell` with its default `fullHeight`, and a viewport that reaches the
screen's edges (see [What an app does itself](#what-an-app-does-itself)).

## Press and hover

### Hover needs a real pointer

A hover style only applies under `(hover: hover) and (pointer: fine)`. A
phone fakes a hover on the element last tapped and keeps it until the next
tap elsewhere, so a button stays lit after it was used. The press itself is
shown with `:active`, with the same tint, so a tap still answers.

Verify: tap a ghost button on a phone, lift, and the tint goes; hold it, and
the tint shows. With a mouse, hover tints it.

In Ivy: `media.hover` in `media.stylex.ts`, used by Button, IconButton, the
field controls, Select, Combobox, Tabs, Callout, Table and the shell's
navigation. Chips and Rail follow when their owners next touch them.

### No tap flash, no double-tap delay

The browser's gray flash over a tapped link is turned off, since every
control draws its own press. Links, buttons, fields and elements with a
button, link or tab role take `touch-action: manipulation`, so a tap answers
at once instead of waiting to see whether a second tap makes it a zoom.

Verify: tap a card or a link: no gray box, and the press state shows at once.

In Ivy: `base.css`.

### Interface text does not select

The body does not select. A held finger on a label raises no selection
handles or Copy menu, and a drag across the page selects nothing, as in a
native app. Fields, editable regions, `pre` and `code` still select; WebKit
needs each to say so itself under an inherited `none`. Anything people copy
gets a copy button or `user-select: text`.

Verify: hold a heading: nothing selects. Hold the text in a field: it does.

In Ivy: `base.css`.

### Nothing is lifted out to drag

An image is never dragged out of the interface as a ghost copy. Under a
finger, a held link or image is not lifted out for drag and drop and raises
no link preview or image menu: a long press is the app's to answer. A mouse
can still drag a link to a new tab.

Verify: **device**, hold a card's image: no preview, no Save Image menu.

In Ivy: `base.css`; ContextMenu's region and the tab bar repeat it where it
matters most.

### Type keeps its size on its side

`text-size-adjust: 100%`, so turning a phone sideways does not enlarge the
type.

In Ivy: `base.css`.

## Long press

### A held card opens its actions

Holding a card, a row or a tile for half a second opens a menu of what can be
done with it, as a right click does on a desktop. The same menu is on a
visible button for a mouse and the keyboard, and opens from a right click
(hanging from the pointer, as a desktop menu does) and the keyboard's menu
key. Where the device can vibrate, a short buzz marks the moment; an iPhone
has no web vibration and stays silent.

Verify: hold a card on `/phone`: the menu opens beside its button after half a
second, while the finger is still down.

In Ivy: `ContextMenu` on `useLongPress` and `haptic`, built on Ivy's Menu.

### The release does not open what was held

Lifting the finger after a long press makes a click. Left alone, it opens the
card that was held, or lands on the menu's backdrop, which closes the menu it
just opened. That one click is swallowed wherever it lands, and so are the
mouse events a browser makes up for the lifted finger, which would otherwise
light up the menu item under it.

Verify: hold a card, lift: the menu stays open, nothing in it looks chosen,
and the card has not opened.

In Ivy: `useLongPress`, listening on the window from the moment the press
fires until its click arrives, 600ms pass, or a new press starts.

### The next tap works

The fix above was first written as "swallow the next click for 400ms", which
also ate the first tap on a menu item when it came quickly. React bubbles a
portal's events through the component that opened it, so the menu's tap
looked like the card's. Now only the release's own click is swallowed: a new
press anywhere ends the swallowing, and the card's handlers only count events
inside its own DOM.

Verify: hold a card, lift, and at once tap Share: it runs on the first tap.

In Ivy: `useLongPress`; tests in `shell.test.tsx` cover a tap in a portal.

### The finger cannot choose an item

While the finger that opened the menu is still down, the menu takes no
touch. Without that, lifting over an item would choose it.

In Ivy: `ContextMenu`.

### Moving is scrolling, not holding

Moving more than 10px, a second finger, or the browser taking the touch for a
scroll cancels the press. A long press answers touch alone by default: a
mouse has a right click, and a held mouse button starts a selection or a
drag. Where the browser raises its own long-press menu first, as Android can,
the press answers it instead.

Verify: start a hold on a card and scroll: no menu.

In Ivy: `useLongPress` (`tolerance`, `pointerTypes`).

## Phone tab bar

### A floating glass capsule

On a phone, primary navigation is a capsule floating over the bottom of the
page: frosted glass that blurs what scrolls under it, with icons and labels,
and a count on a tab that has one. It clears the home indicator and the
screen's rounded corners through the safe-area insets, and the page gets
enough room at its foot that its last row is never hidden behind it. The
glass is drawn with white rims and a canvas tint, so one recipe works on light
and dark canvases.

Verify: open `/phone` at 390px in light and dark; scroll a page full of color
under the bar.

In Ivy: `TabBar`, used by `AppShell` with `phoneNav="tabs"`.

### An item set apart

An item marked `apart`, usually Search, sits beside the capsule as its own
round glass button with an icon only, as Apple's apps place it. It replaces
the old `phoneAction` slot, which drew an action rather than a destination.

In Ivy: `NavItem.apart`.

### The lens

Holding a tab for a moment, or sliding along the bar at once, raises a lens:
a bead of glass that magnifies the tab under it, follows the finger with a
spring, stretches with speed, and settles on the tab the finger lifts over,
which then opens. Letting go over the tab already open opens nothing. A
plain tap stays a plain tap, and a mouse never raises the lens.

The lens is drawn from springs, not keyframes, so it can change direction
mid-flight: position (stiffness 700, damping 48), rise (260, 22), stretch up
to 28% at speed, and the capsule swelling 4.5% while the lens is up. A press
held 160ms, or moved 6px, raises it.

Verify: hold Home on `/phone`, slide to Activity and lift; Activity opens.
Video: `tab-bar-lens-*.webm` in the verification captures.

In Ivy: `TabBar`'s lens.

### A held tab is not a link

The capsule takes the whole touch (`touch-action: none`), its links are not
draggable, and the click the lift makes is swallowed, so the lens never
selects text, drags a link out, raises a link preview, or opens a tab twice.

In Ivy: `TabBar`.

### The open tab scrolls to the top

Tapping the tab already open scrolls its page to the top, smoothly unless
motion is reduced, as every phone app does.

Verify: scroll down on `/phone`, tap Home.

In Ivy: `TabBar`, `scrollToTop`.

### Each tab keeps its place

Switching tabs returns each to where it was scrolled, and waits for the page
to be tall enough before restoring.

In Ivy: `useScrollMemory(key)`.

## Moving between pages

### Push and pop slide

A page opened from another slides in from the trailing edge over it, while
the page beneath drifts back by a third and dims; going back reverses it.
260ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`, mirrored in right-to-left text, and
nothing at all under reduced motion. The tab bar stays put when both pages
show it, and goes with its page when the new page covers it.

Verify: open a card on `/phone`, then tap back. Video: `push-pop-*.webm`.

In Ivy: `startNavigation(direction, update)` and the view transition rules in
`base.css`, keyed on the transition types `ivy-push` and `ivy-pop`, which a
router or React's `addTransitionType` can pass as well.

### The browser's swipe back is not drawn twice

Safari draws its own animation for a swipe back from the screen's edge. A
second slide after it reads as a glitch. When the `popstate` says the browser
has drawn the step (`hasUAVisualTransition`), the page changes at once.

Verify: **device**, swipe back from the left edge: one slide, not two.

In Ivy: `startNavigation`'s `event` option.

### The tap that navigates keeps its powers

A slide cannot keep the tap. The browser runs a view transition's update only
after it has pictured the current page, a frame later, so focus the new page
moves no longer raises iOS's keyboard, and media it starts may not play sound.
A page that must act within the tap, such as a search page that opens with
its field focused, or a player that starts with sound, changes at once
instead: it is committed synchronously inside the tap, without a slide.

Verify: **device**, open a page that focuses a field as it opens, with
`immediate`: the keyboard comes up.

In Ivy: `startNavigation`'s `immediate` option, with `flushSync`.

### A pushed page is the document

A page pushed over the shell is a real page, not a scrolling box: it is the
document's scroller, so iOS's status bar tap scrolls it to the top, its
toolbar collapses on scroll, and it bounces at its edges. The shell beneath is
pinned where it was scrolled, made inert and hidden, and on the way back
returns to the same place before the next frame is drawn. Focus moves to the
new page and back to what opened it. A page opened straight from a link, with
no shell scrolled beneath, works the same.

Verify: scroll the list on `/phone`, open a card, go back: the list is where
it was.

In Ivy: `StackPage` inside `AppShell`.

### The status bar stays legible

Over a pushed page, a soft shade of the canvas under the status bar keeps the
clock readable over a bright image. Over the shell, a frosted strip does the
same. After a swipe back, Safari can show that strip unblurred until something
repaints it; the shell repaints it on `popstate` and `pageshow`, and again
350ms later, after the browser's own animation.

Verify: **device**, in the installed app, swipe back and look at the strip.

In Ivy: `StackPage`'s shade; `AppShell`'s status strip.

### Something carried between pages

An element can be carried into the next page, such as a card's image growing
into the page's header, by giving `startNavigation` the element now and a
finder for its place on the next page. While it flies, the pages cross-fade
instead of sliding, as a phone's zoom from a card does. A page sliding under
the carried element would tear from anything named to draw above it, such as
the new page's title fading in over the image.

Verify: **browser**, pause a carry halfway: the new page's words sit where they
land, not ahead of a sliding page.

In Ivy: `startNavigation`'s `carry` option.

### A home screen has no bar

An app's own home screens on a phone carry no bar: the app's mark at the
start, the account at the end, on the canvas under the status bar, and the
page's large title below, all scrolling away together. A bar with a boxed
icon and the app's name reads as a web page's header. The plain header pads
itself by the top inset and 24px more, lines its ends up with a 16px gutter,
and shows the mark alone, the app's name still the link's accessible name.
A wide shell keeps its bar.

In Ivy: `AppShell` with `phoneHeader="plain"` and a `ShellBrand` (`{ mark,
name, href }`) as its `brand`.

### A dragged sheet keeps its dim

As a bottom sheet is dragged down, the scrim behind it lightens with the
share of the sheet's height it has moved, `p`, squared: 85% of the dim at
40%, half at 70%, none once the sheet is gone. Fading by `p` itself left the
page looking lit while most of the sheet was still up. The scrim follows the
finger frame for frame, with no easing to lag it, and eases back over 400ms
when the sheet springs back. Reduced motion drops the easing; the scrim
still follows the drag, which is the finger's own movement.

In Ivy: `Sheet`, and `Dialog` on a phone.

### Pull to stretch

On a page with an image at its head, pulling past the top stretches the image
to fill the gap the bounce opens, instead of showing the canvas behind it.
iOS reports the pull as a negative scroll position, which the image follows
with a scale anchored at its foot.

Verify: **device**, pull down a pushed page on `/phone`.

In Ivy: `PullStretch`.

## The installed app

### No zoom, no sideways scroll

Installed to the home screen, the app does not pinch or double-tap zoom and
nothing pans it sideways. It still bounces at its top and bottom, as a native
list does. A browser tab keeps zoom, which people who need it rely on. iOS
ignores the viewport's zoom settings, so its gesture events are cancelled as
well.

Verify: **device**, pinch the installed app: nothing. Pinch in Safari: zoom.

In Ivy: `base.css` under `display-mode: standalone`, and
`useInstalledZoomLock`, which `AppShell` runs.

### Nothing chains past an inner scroller

A scroller inside the page, such as a sheet, a menu or a wide table, stops
its own overscroll instead of scrolling the page behind it.

In Ivy: `overscroll-behavior: contain` on popups, overlays, sheets, tables
and rails.

### The canvas is painted before any script

The document's background is the canvas color from the first paint, so the
area a bounce opens, and the frame before the app renders, is never white on
a dark theme.

In Ivy: `base.css`.

### Edge to edge

The header, the tab bar and the status strip pad themselves with the
safe-area insets, so with `viewport-fit=cover` the app runs under the status
bar and the home indicator without hiding anything behind them.

In Ivy: `AppShell`, `TabBar`.

### Knowing it is installed

`isInstalledApp()` and `useInstalledApp()` say whether the app runs from the
home screen, from `display-mode: standalone` or iOS's `navigator.standalone`.

### The browser's chrome matches the theme

The `theme-color` meta follows the shell's canvas, so the status bar and
Safari's toolbars match light and dark and change with the theme.

In Ivy: `useThemeColor`, which `AppShell` runs.

### The first frame has its insets

Launched from the home screen, iOS can render the first frame before the
status bar's inset is known, and the header jumps down a moment later.
`whenScreenReady()` resolves once the inset is there, or after 500ms at most;
an app awaits it before its first render.

## What an app does itself

Ivy cannot set these from a component:

- The viewport: `<meta name="viewport" content="width=device-width,
  initial-scale=1, viewport-fit=cover">`.
- On iOS, `<meta name="apple-mobile-web-app-capable" content="yes">` and
  `<meta name="apple-mobile-web-app-status-bar-style"
  content="black-translucent">`, so the page draws under the status bar.
- A `<meta name="theme-color">` without a `media` attribute for
  `useThemeColor` to write, and a web app manifest.
- Its routing: wrap each page change in `startNavigation`, pass the
  `popstate` event on a step back, and render a pushed page in `StackPage`.
- `await whenScreenReady()` before the first render.
- Anything a person copies: a copy button, or `user-select: text` on it.
