---
"@dxnter/ui": minor
---

Add `Board`, columns of cards a person moves through stages, such as a project's tasks by status. Each card's grip moves it: drag it with a mouse, hold it and drag on a touch screen, or press Space, move it with the arrow keys within its column and across to the next, and press Space again. A polite live region announces every pick-up, move and drop, such as "Moved Write the onboarding emails to Done, position 3 of 3." Each card also gets a "Move to" group of menu items for its Menu. A column with no cards shows a "No cards" drop target, a tall column scrolls its own cards, and the columns scroll sideways, following a card held near the edge. A board narrower than 640px shows one column at a time, chosen with a SegmentedControl above it. `disabled` turns off every grip and move. `onMove` is called with the columns in their new order and the move that made it.
