import { BarChart } from "@dxnter/charts";

import { mount } from "./mount.tsx";

mount(
  <BarChart
    title="Orders by month"
    data={[
      { month: "Jan", orders: 12 },
      { month: "Feb", orders: 18 },
    ]}
    x="month"
    series={[{ key: "orders", label: "Orders" }]}
  />,
);
