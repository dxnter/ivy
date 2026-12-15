import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import "./global.css";
import { LinkProvider, ToastProvider, TooltipProvider } from "@dxnter/ui";
import { space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import type { ComponentType, ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { ButtonMatrix } from "./components/page.tsx";

const s = stylex.create({
  main: { maxWidth: 960, marginInline: "auto", padding: space[4] },
  example: { marginInline: 0, marginBlock: space[4], minWidth: 0 },
  row: {
    display: "flex",
    flexWrap: "wrap",
    gap: space[3],
    alignItems: "center",
  },
  stack: {
    display: "flex",
    flexDirection: "column",
    gap: space[4],
    maxWidth: "24rem",
  },
  fill: { width: "100%" },
});

function Example({
  layout = "row",
  children,
}: {
  layout?: "row" | "stack" | "fill";
  children: ReactNode;
}) {
  return <figure {...stylex.props(s.example, s[layout])}>{children}</figure>;
}

const specimens = import.meta.glob<
  ComponentType<{ components: { Example: typeof Example } }>
>("../../docs/content/docs/{components,charts}/*.mdx", {
  eager: true,
  import: "default",
});

const host = document.getElementById("root");
if (!host) {
  throw new Error("Missing workbench root");
}
const pages = location.hash.slice(1).split(",");
createRoot(host).render(
  <LinkProvider navigate={() => {}}>
    <TooltipProvider>
      <ToastProvider>
        <main {...stylex.props(s.main)}>
          <h1>Component examples</h1>
          {pages.map((page) => {
            const Content = specimens[`../../docs/content/docs/${page}.mdx`];
            if (!Content) {
              throw new Error(`No examples for ${page}`);
            }
            return (
              <section key={page} data-page={page}>
                <h2>{page}</h2>
                {page === "components/button" && <ButtonMatrix />}
                <Content components={{ Example }} />
              </section>
            );
          })}
        </main>
      </ToastProvider>
    </TooltipProvider>
  </LinkProvider>,
);
