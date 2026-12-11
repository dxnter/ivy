# Codes, lists and confirmation

Four patterns settled while rebuilding account screens (a profile, its signed-in
devices and keys, the people invited to share it, and a code read off a TV):
`CodeField`, `ListRow` with `InlineEdit`, `useConfirm` and `CopyField`.

## A code is entered one box per character

`CodeField` wraps Base UI's `OTPField`. A code read off another screen gets one
box per character, grouped the way that screen groups it: `groups={[3, 3, 3]}`
joins each three boxes into one, with shared borders, and leaves a gap
between the groups. Typing moves on, Backspace moves back,
and a pasted code fills every box after spaces and dashes are stripped.

- Numeric codes default to `inputMode="numeric"` and
  `autocomplete="one-time-code"`, so a phone shows the number pad and offers a
  code it received.
- `onValueComplete` fires on the last character, so a typed code sends itself.
  The page keeps a submit button anyway, for a pasted or prefilled code and for
  anyone who expects one.
- A refusal marks every box invalid and says why under the field. The next
  edit clears it.
- On a phone, nine boxes apart came to about 30px each on a 390px screen.
  Joined in their groups they lose the gaps between them and come to about
  35px. A longer code should drop the boxes for a plain `Input`.

## A row answers across its width; its buttons sit above that

`ListRow` lays out an icon, a title with badges, a description, a meta value and
actions. When it opens something (`onPress`), the press answers across the
whole row through a stretched `::before`, while its own buttons stay above it
and keep their own press. The focus ring is drawn on the row, not the title.
Under 480px of list width (a container query, not the viewport) the meta moves
under the title.

Rename happens in place with `InlineEdit`: Enter saves, Escape puts the old
name back, and focus returns to its pencil button. A promise from `onSave` keeps
the field busy, and its rejection is shown under the field. A rename opened from
a row's menu passes `editing` and `onEditingChange`, and the menu's
`finalFocus` declines to take focus back, so it lands in the field.

## One confirmation per page

`useConfirm()` returns a `confirm(options)` that resolves true or false and
the one `AlertDialog` that shows it. A page renders that element once and
awaits `confirm` before anything that cannot be undone: signing a device out,
removing a key or a person, cancelling an invite. With `onConfirm`, the dialog
stays open while the work runs and shows a failure inside itself rather than
closing on an error the person never saw. The alert dialog stays centered on a
phone (see [0014](0014-toast-durations-and-layering.md)).

## Copying says so twice

`CopyField` shows a value in the code face with a Copy button, and a Share
button where the browser has a share sheet. Copying turns the button to Copied
for two seconds and raises a toast, so the confirmation is seen whether the
eye is on the button or not. The `label` is a noun phrase that names both
buttons ("Copy invite link", "Share invite link").

## Roles

A role choice is a `Select` whose options carry a `description` (what the role
can do). No separate component was needed.
