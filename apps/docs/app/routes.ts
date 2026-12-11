import { index, route } from "@react-router/dev/routes";
import type { RouteConfig } from "@react-router/dev/routes";

export default [
  route("llms.txt", "routes/llms.txt.ts"),
  route("llms-full.txt", "routes/llms-full.txt.ts"),
  route("llms.mdx/*", "routes/llms.mdx.ts"),
  route("og/*", "routes/og.tsx"),
  // A splat route does not render at "/" when the site is prerendered, so the
  // home page needs an index route of its own.
  index("routes/page.tsx", { id: "home" }),
  route("*", "routes/page.tsx"),
] satisfies RouteConfig;
