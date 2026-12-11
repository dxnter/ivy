import { fumadocsMdx } from "fumadocs-mdx/vite";

import { remarkProps } from "./remark-props.ts";

/**
 * Fumadocs' MDX compiler with the site's own plugins, for Vite and for the
 * prerender in react-router.config.ts, which compiles the pages again.
 */
export const mdx = () =>
  fumadocsMdx({
    globalOptions: {
      mdxOptions: { remarkPlugins: (defaults) => [...defaults, remarkProps] },
    },
  });
