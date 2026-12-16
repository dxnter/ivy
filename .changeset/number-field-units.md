---
"@dxnter/ui": minor
---

`NumberField` takes `unit`, drawn after the number and outside the typed text, such as "kg" or "%", and `units`, a menu of units each with a `factor` to the base unit. `value`, `min` and `max` stay in the base unit; choosing a unit converts the number shown and calls `onUnitChange`. Both describe the input to assistive technology. The unit type is exported as `NumberFieldUnit`.

**Breaking:** a `format` with `style: "currency"` now draws the currency's symbol beside the number, on the side the locale writes it, instead of in the input's text: the field reads "86.40" with "$" before it. The value and the typed number are unchanged. To migrate, update anything that reads the input's text and expects the symbol in it, such as a test matching "$86.40".
