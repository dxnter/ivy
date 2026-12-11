---
"@dxnter/ui": patch
---

Calendar, RangeCalendar and MonthCalendar hydrate when the server's date or time zone differs from the browser's. They read today through `useSyncExternalStore`, so a server and the render that hydrates its page both leave today unknown and mark no date; the browser's today follows right after hydrating. A calendar with no value and no `defaultMonth`, or a MonthCalendar with no value and no `defaultYear`, renders hidden on the server and opens on today's month or year once it hydrates. A client-only app sees today on the first render, as before. AppShell's header navigation no longer runs under the actions when the bar is too narrow for every item: it narrows and scrolls sideways with no scrollbar, and a mouse drags it.
