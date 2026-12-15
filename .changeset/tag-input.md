---
"@dxnter/ui": minor
---

Add `TagInput`, for free text entered as separate values such as email addresses or tags. Enter or a comma adds what was typed as a chip, a pasted list splits on commas, semicolons and new lines, and an entry already in the list in any case is not added twice. `validate` keeps an entry that fails in the danger tone with its reason and holds the form back until it is fixed or removed; pressing a chip puts its text back in the field. `max` limits the number of entries, and `name` submits one value per entry. Inside a `Field` it takes the label, description, error and disabled state. Combobox's chips inside the field now share their look with `TagInput`; nothing changes for Combobox users.
