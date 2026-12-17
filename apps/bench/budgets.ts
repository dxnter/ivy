// The most each scenario in scenarios/ may ship, in KiB gzipped: `js` is the
// JavaScript a page loads before it renders, `lazy` the chunks it loads
// later through import(), and `css` the stylesheet. `pnpm bench --check` fails when a scenario goes over
// one, and CI runs it after every build.
//
// Each budget sits a little above the size last measured. When a change
// makes a scenario smaller, lower its budget in the same commit so the saving
// holds. When a change makes one larger on purpose, raise it and say why in
// the commit. `pnpm bench --update` rewrites this file 2 percent and 0.2 KiB
// above the sizes it measures; read the diff before committing it.

export interface Budget {
  js: number;
  lazy: number;
  css: number;
}

export const budgets = {
  empty: { js: 67.4, lazy: 0.2, css: 0.2 },
  setup: { js: 67.4, lazy: 0.2, css: 4.1 },
  button: { js: 77.8, lazy: 23.3, css: 7.2 },
  "button-hold": { js: 77.8, lazy: 23.3, css: 7.2 },
  "button-namespace": { js: 77.7, lazy: 23.3, css: 7.2 },
  "button-reexport": { js: 77.7, lazy: 23.3, css: 7.2 },
  badge: { js: 69.9, lazy: 0.2, css: 5.3 },
  dialog: { js: 112.2, lazy: 14, css: 8.5 },
  select: { js: 112.8, lazy: 0.2, css: 6.6 },
  table: { js: 71.9, lazy: 0.2, css: 6 },
  tooltip: { js: 104.8, lazy: 0.6, css: 7.3 },
  "sortable-list": { js: 94.1, lazy: 23.3, css: 8.1 },
  board: { js: 112, lazy: 21.1, css: 8.5 },
  sparkline: { js: 71.4, lazy: 0.2, css: 4.5 },
  "bar-chart": { js: 200.2, lazy: 0.2, css: 7.7 },
  everything: { js: 376.8, lazy: 0.6, css: 23.2 },
} satisfies Record<string, Budget>;
