---
"@dxnter/ui": minor
---

Form controls behave alike when read-only, invalid or described:

- `Textarea` sits on a sunken background when `readOnly`, as `Input` does.
- `Checkbox` takes `error`, and shows the message for a failed `required` once a `Form` validates it, as `RadioGroup` does.
- A `Radio`'s `description` is attached to it with `aria-describedby`, so a screen reader reads it after the label.
- A `Field` with `messages` shows an error a `Form` holds for it, such as one from the server, where it showed nothing.

**Breaking:** a read-only `Select` no longer opens, as a read-only `DatePicker` does not; it shows its value and stays focusable. The default file rejection messages end with a period, as Ivy's other error text does ("plan.pdf must be a PNG."), so code that adds its own period or matches the old text needs updating. `DropZone`'s announcement adds a period only to a reason that has none.
