# Dates are ISO strings, with no date library

Ivy's date components take and return calendar dates as ISO strings:
`"2026-12-10"` for a date, `"2026-12"` for a month, and `{ start, end }` of
two dates for a range. `min`, `max` and the callbacks that mark or disable a
date use the same strings. Ivy adds no date library: the arithmetic is
integer arithmetic on days, and names come from `Intl`.

## Why

A calendar date has no time and no time zone. A `Date` is an instant, so a
date held in one moves a day when it is read in another zone, and every
consumer has to remember to build and read it in local time. A string cannot
drift.

Strings are also what everything around a picker already speaks. A native
`<input type="date">` and `<input type="month">` hold exactly these values, so
a picker submits the same thing a native input would, and `min` and `max`
read the way the native attributes do. They serialize into JSON, URLs and
storage unchanged, compare correctly as strings, and are `Temporal.PlainDate`'s
and `Temporal.PlainYearMonth`'s own `toString()`, so moving to Temporal later
is a parse, not a rewrite. An app that keys its data by day can answer
`isDateMarked` with a `Set` lookup and no conversion.

The alternatives were weaker for Ivy. A `{ year, month, day }` object is as
safe but needs helpers to compare, serialize and look up, and a new object
every render. `@internationalized/date`, which React Aria uses, is the
complete answer for other calendars and time zones, but Ivy's apps use the
Gregorian calendar only, and the whole of what the components need is under
300 lines. Temporal itself ships in Node 26, Chrome and Firefox but not yet in
every browser Ivy supports, so Ivy does not depend on it.

## How it works

- Inside, a date is a whole number of days since 1970-01-01 and a month a
  whole number of months since year 0, converted with Howard Hinnant's exact
  civil-date algorithms. Stepping by day, week, month or year is addition;
  a month step keeps the day of the month or clamps it to the month's last.
- Month and weekday names, the heading, the trigger's text and ranges such as
  "Dec 4 – 10, 2026" come from `Intl.DateTimeFormat`, formatted in UTC from
  the day number, so the time zone never enters.
- The first day of the week comes from `Intl.Locale`'s week info where the
  browser has it, and otherwise from CLDR's list of regions that start on
  Sunday or Saturday. `firstDayOfWeek` overrides it.
- An unparseable string is treated as no value, never as an error.
- `today()` is exported: today in the person's own time zone, as a string.

## Consequences

- Components and apps never construct a `Date` for a calendar date.
- A consumer that needs a weekday from a string parses it with
  ``new Date(`${date}T00:00`)``, which is local time; Ivy exports no further
  date helpers until an app needs one.
- Other calendar systems and dates with times are out of scope. Adding them
  is the point at which a date library, or Temporal, earns its place.
