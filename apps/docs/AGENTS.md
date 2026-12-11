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

A props table lists Ivy's own props first. The props a part passes through
from Base UI, and the HTML attributes of the element beneath it, follow it
folded away on the page and under their own headings in the Markdown. A
type that names one of Ivy's types links to that type's `<Props>` table, or
to a heading that is the type's name, such as `### TrendComparison`; without
either, it links to the declaration on GitHub. To keep a type's link on the
site, give the type its own `<Props>` table.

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

Follow an example with its code, imports included. The site moves that code
block into the example, behind its Code tab, and keeps it in the page's
Markdown in place of the example. An example of components the page defines
needs no code block after it: its Code tab and its Markdown show their
source. Any other example without a code block shows its own JSX. Specimens
of the site's own components have no Code tab and are left out of the
Markdown.

Every example has a width switch, Desktop and Phone, which narrows its stage
to a phone's 390 pixels. Layouts built on container queries respond to it;
ones built on the viewport's media queries do not.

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

## Guidelines and keyboard tables

`## Guidelines` sits immediately before `## States`, or before
`## Accessibility` on a page with no states. It holds one or two pairs of
the right way and the wrong, which need no import:

```mdx
<DoDont>
  <Do caption="Name the action the button takes.">
    <Button variant="primary">Save changes</Button>
  </Do>
  <Dont caption="Don’t use a vague label such as OK.">
    <Button variant="primary">OK</Button>
  </Dont>
</DoDont>
```

Both sides show the same situation with live Ivy components and real
props, so the difference is what the reader sees. Each caption is one
sentence ending in a period. Ground the pair in guidance the repository
already gives: a doc comment, a decision, the page's own prose or the
interface-copy rules. Write both sides to read in light and dark, and put no
code block after a pair.

A component that answers keys gets a `### Keyboard` subsection inside
`## Accessibility`, with a `| Key | Action |` table. Write each key with
`Kbd`, imported from `@dxnter/ui`, and its name spelled out:
`<Kbd>Down Arrow</Kbd>`, `<Kbd>Escape</Kbd>`. A combination is one `Kbd` per key
joined by " + ", as `<Kbd>Shift</Kbd> + <Kbd>Tab</Kbd>`. Every row is
something the source does: read the key handlers in `packages/ui/src` and in
the Base UI it wraps, not what a pattern usually does. A component with no
keys of its own, such as a link, has no table.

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

Code blocks are highlighted at build time in Ivy's syntax tokens and drawn
with Ivy's `CodeBlock`, with a copy button. Give a language, and a `title`
when the code is a file:

````mdx
```ts title="vite.config.ts"
…
```
````

A comment marks a line: `// [!code highlight]` tints it, `// [!code ++]`
and `// [!code --]` mark it added or removed. The comment is not shown.

An install command is an `npm` block written with npm; the site turns it
into a tab for each of pnpm, npm, Yarn and Bun, and the reader's choice
holds across pages:

````mdx
```npm
npm install @dxnter/ui
```
````

## Checking a page

The dev server (`pnpm dev` in `apps/docs`, port 5191) renders a page at
`http://localhost:5191/<path>`. A page that does not compile shows the error
there and in the server's output. Before calling a page done, open it, check
both themes in its examples, and read its `.md` at
`http://localhost:5191/llms.mdx/<path>.md`. Format with
`pnpm exec oxfmt <files>`, and `pnpm build` in `apps/docs` must pass.
