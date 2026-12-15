import { syntaxTheme } from "@dxnter/ui/syntax-theme";
import { rehypeCodeDefaultOptions } from "fumadocs-core/mdx-plugins";
import { fumadocsMdx } from "fumadocs-mdx/vite";

import { remarkExamples, remarkOnlyExamples } from "./remark-examples.ts";
import { remarkProps } from "./remark-props.ts";
import { remarkUnwrap } from "./remark-unwrap.ts";

/**
 * Fumadocs' MDX compiler with the site's own plugins, for Vite and for the
 * prerender in react-router.config.ts, which compiles the pages again.
 */
export const mdx = () =>
  fumadocsMdx({
    globalOptions: {
      mdxOptions: {
        remarkPlugins: (defaults) => [
          ...defaults,
          remarkProps,
          remarkUnwrap,
          remarkExamples,
        ],
        // One highlight in Ivy's syntax tokens, which follow the theme.
        rehypeCodeOptions: {
          themes: { light: syntaxTheme },
          defaultColor: "light",
          transformers: [
            ...(rehypeCodeDefaultOptions.transformers ?? []),
            {
              name: "ivy:language",
              pre(node) {
                node.properties["data-language"] = this.options.lang;
              },
            },
          ],
        },
        // An npm command becomes a tab per package manager; the reader's
        // choice holds across the site.
        remarkNpmOptions: { persist: { id: "package-manager" } },
      },
    },
  });

export const workbenchMdx = () =>
  fumadocsMdx({
    globalOptions: {
      mdxOptions: { remarkPlugins: [remarkUnwrap, remarkOnlyExamples] },
    },
  });
