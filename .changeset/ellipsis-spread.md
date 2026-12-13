---
"@dxnter/config": patch
---

`ivy/ellipsis` leaves three periods alone when they start spread or rest syntax (`...rows`, `...[a]`, `...{ a }`, `...(a)`). A string that holds code, such as a snippet or a generated declaration, used to be rewritten into code that no longer runs, and `oxlint --fix` applied that without a prompt.
