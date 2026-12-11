# Writing the docs

The site documents Ivy for people and for agents. Every page is MDX in
`content/docs`, and every page is also served as Markdown at its path plus
`.md`, so what a page says in prose and tables is what an agent reads. The
repository's own `AGENTS.md` applies here too: fixtures only, nothing about
the private apps built on Ivy, American spelling.

## Where a page goes

The sidebar is the `meta.json` in each folder of `content/docs`. A separator
such as `---Forms---` starts a sidebar section. A page's slug is its file
name, kebab case: `segmented-control.mdx` is `/components/segmented-control`.
Add a page to its folder's `meta.json`, or it is left out of the sidebar.

## Frontmatter

```mdx
---
title: SegmentedControl
description: A compact choice of one value from two to seven short options.
---
```

The title of a component page is the component's name as it is imported. The
description is one sentence ending in a period, usually the first line of the
component's doc comment in `packages/ui/src`. It shows under the title, in
search and in `llms.txt`. Quote a description that holds a colon and a
space; unquoted, it breaks the YAML and every page with it.

## A component page

In this order, leaving out what does not apply:

1. An `<Example>` of the common case, then the code for it, imports included.
2. A paragraph on when to use it, and what to use instead when it does not
   fit, linking that page.
3. A section per choice the component offers, such as `## Variants` and
   `## Sizes`, each with an example and what each option is for.
4. `## States`: every state it has, rendered: disabled, loading, invalid,
   empty, read-only. A component is not documented until each shows.
5. `## Accessibility` when there is something to do or know: the label it
   needs, its keyboard keys, what a screen reader announces.
6. `## Props`, with `<Props name="SegmentedControlProps" />` for the main
   part and a `### Segment` and `<Props name="SegmentProps" />` for each other
   part a reader composes. The tables come from the source at build time; do
   not write props tables by hand.

A family exported from one module, such as `Menu` and `MenuItem` or `Table`
and `TableRow`, shares one page under the main part's name.

## Examples

`<Example>`, `<Props>`, `<Cards>` and `<Card>` need no import. Import Ivy as
an app does:

```mdx
import { SegmentedControl, Segment } from "@dxnter/ui";
import { iconList, iconLayoutGrid } from "@dxnter/ui/icons";

<Example>
  <SegmentedControl label="View" defaultValue="list">
    <Segment value="list" icon={iconList}>
      List
    </Segment>
    <Segment value="grid" icon={iconLayoutGrid}>
      Grid
    </Segment>
  </SegmentedControl>
</Example>
```

`<Example>` centers controls in a row. `<Example layout="stack">` stacks them
at a form's width, for fields. `<Example layout="fill">` gives one wide thing,
a table, a chart or a shell, the full width. Each example has its own light
and dark switch, so write it to read in both.

An example that holds state is a component exported from the page:

```mdx
import { useState } from "react";

export function Controlled() {
  const [value, setValue] = useState("week");
  return (
    <SegmentedControl label="Period" value={value} onValueChange={setValue}>
      …
    </SegmentedControl>
  );
}

<Example>
  <Controlled />
</Example>
```

Follow an example with its code. In the page's Markdown for agents, an
example with code after it is left out, since the code shows it; an example
of components the page defines is written as their source; any other example
is written as its JSX.

The site is prerendered, so an example renders the same at build time and in
the reader's browser or it fails to hydrate. Write dates as fixed ISO
strings, never today's date, and pass `locale="en-US"` to a component that
formats dates, numbers or sizes in the reader's language.

Leave MDX comments (`{/* … */}`) out: Oxfmt rewrites them into text that
does not compile.

Read the component's source before writing about it. Every prop and value in
an example or code block exists, and every claim about behavior is one the
source makes. The doc comments in `packages/ui/src` are the first source;
`docs/design/decisions` says why things are as they are; `apps/site/src` has
the old workbench's demos, which show real use.

## Fixtures

Examples show invented things: people named Ana Lima or Theo Park, a project
called Northwind, an order #1042 of $86.40, a card ending 4242, dates in 2026.
Write them from scratch. No real people, accounts, places or amounts.

## Prose

Plain declarative sentences, specific nouns and precise verbs. Say what the
component does and when to reach for it; skip what the example already
shows. No marketing words (powerful, seamless, beautiful), no "simply" or
"just". Headings are sentence case. Interface copy in examples follows Ivy's
rules: a failure starts with "Could not", an ellipsis is one character, and
"and" is written out.

## Code blocks

Code blocks are highlighted at build time and get a copy button. Give a
language, and a `title` when the code is a file:

````mdx
```ts title="vite.config.ts"
…
```
````

## Checking a page

The dev server (`pnpm dev` in `apps/docs`, port 5191) renders a page at
`http://localhost:5191/<path>`. A page that does not compile shows the error
there and in the server's output. Before calling a page done, open it, check
both themes in its examples, and read its `.md` at
`http://localhost:5191/llms.mdx/<path>.md`. Format with
`pnpm exec oxfmt <files>`, and `pnpm build` in `apps/docs` must pass.
