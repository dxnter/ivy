import { RuleTester } from "oxlint/plugins-dev";

import { chartTimeZone } from "./chart-time-zone.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;
const charts =
  'import { SmallMultiples, TrendChart, TrendComparison } from "@dxnter/charts";\n';

new RuleTester().run("chart-time-zone", chartTimeZone, {
  valid: [
    `${charts}const view = <TrendChart title="Latency" points={points} format={ms} timeZone="UTC" />;`,
    `${charts}const view = <TrendComparison series={series} format={ms} timeZone={account.timeZone} />;`,
    `${charts}const view = <SmallMultiples label="Routes" rows={rows} format={ms} timeZone="Europe/Berlin" />;`,
    // Its own formatters write every time it shows.
    `${charts}const view = <TrendChart points={points} format={ms} formatTime={at} formatTick={tick} />;`,
    `${charts}const view = <SmallMultiples label="Routes" rows={rows} format={ms} formatTime={at} />;`,
    // A spread may carry the time zone.
    `${charts}const view = <TrendChart {...trend} />;`,
    `${charts}const view = <TrendComparison series={series} {...shared} />;`,
    // Charts that write no time of day.
    'import { BarChart, LaneChart } from "@dxnter/charts";\nconst view = <><BarChart data={data} format={n} /><LaneChart lanes={lanes} items={items} /></>;',
    // Another component of the same name, not Ivy's.
    'import { TrendChart } from "./trend-chart.tsx";\nconst view = <TrendChart points={points} />;',
    "const view = <TrendChart points={points} />;",
  ].map((code) => ({ ...jsx, code })),
  invalid: [
    {
      code: `${charts}const view = <TrendChart title="Latency" points={points} format={ms} />;`,
      errors: [{ messageId: "zone", data: { chart: "TrendChart" } }],
    },
    {
      code: `${charts}const view = <TrendComparison series={series} format={ms} locale="en-US" />;`,
      errors: [{ messageId: "zone", data: { chart: "TrendComparison" } }],
    },
    {
      code: `${charts}const view = <SmallMultiples label="Routes" rows={rows} format={ms} />;`,
      errors: [{ messageId: "zone", data: { chart: "SmallMultiples" } }],
    },
    // The axis still writes times in the default zone.
    {
      code: `${charts}const view = <TrendChart points={points} format={ms} formatTime={at} />;`,
      errors: [{ messageId: "zone", data: { chart: "TrendChart" } }],
    },
    {
      code: 'import { TrendChart as Trend } from "@dxnter/charts";\nconst view = <Card><Trend points={points} format={ms} /></Card>;',
      errors: [{ messageId: "zone", data: { chart: "TrendChart" } }],
    },
    {
      code: 'import * as charts from "@dxnter/charts";\nconst view = <charts.SmallMultiples label="Routes" rows={rows} format={ms} />;',
      errors: [{ messageId: "zone", data: { chart: "SmallMultiples" } }],
    },
  ].map((test) => ({ ...jsx, ...test })),
});
