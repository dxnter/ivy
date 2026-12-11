import { route } from "@react-router/dev/routes";
import type { RouteConfig } from "@react-router/dev/routes";

export default [
  route("llms.txt", "routes/llms.txt.ts"),
  route("llms-full.txt", "routes/llms-full.txt.ts"),
  route("llms.mdx/*", "routes/llms.mdx.ts"),
  route("*", "routes/page.tsx"),
] satisfies RouteConfig;
