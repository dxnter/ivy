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
  setup: { js: 67.4, lazy: 0.2, css: 3.5 },
  button: { js: 77.8, lazy: 23.3, css: 7.1 },
  "button-hold": { js: 77.8, lazy: 23.3, css: 7.1 },
  badge: { js: 69.9, lazy: 0.2, css: 4.7 },
  dialog: { js: 112.2, lazy: 14, css: 8.3 },
  select: { js: 112.8, lazy: 0.2, css: 6.3 },
  table: { js: 71.9, lazy: 0.2, css: 5.8 },
  tooltip: { js: 104.8, lazy: 0.6, css: 7.2 },
  "sortable-list": { js: 94.1, lazy: 23.3, css: 9.2 },
  board: { js: 112, lazy: 21.1, css: 9.4 },
  sparkline: { js: 71.4, lazy: 0.2, css: 4 },
  "bar-chart": { js: 199.7, lazy: 0.2, css: 8.4 },
  everything: { js: 375.7, lazy: 0.6, css: 22.5 },
} satisfies Record<string, Budget>;
