---
"@dxnter/ui": minor
---

Add `PasswordField`, a password input with a "Show password" button that shows or hides what was typed. `purpose` sets `autocomplete` to `current-password` or `new-password`, and `rules` lists requirements under the field that tick off as they are met, read out politely once typing pauses. Inside a `Field` it takes the label, description, error and disabled state.
