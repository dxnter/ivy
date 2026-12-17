import plexRegular from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?inline";
import plexSemibold from "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff?inline";
import { Resvg } from "@resvg/resvg-js";
import { findPath } from "fumadocs-core/page-tree";
import satori from "satori";

import markSvg from "../../public/mark.svg?raw";
import { source } from "../lib/source.server.ts";
import type { Route } from "./+types/og.ts";

import tokensCss from "@dxnter/ui/tokens.css?raw";

// A page's social image, the picture a link to it shows in a feed or a
// chat: Ivy's mark, the page's section, its title and its description, on
// Ivy's dark canvas. Each page's image is prerendered to /og/<path>.png, and
// the home page's to /og/index.png.

const width = 1200;
const height = 630;

/** The declarations of the rule in tokens.css with exactly this selector. */
function block(selector: string): string {
  const start = tokensCss.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`tokens.css has no ${selector} block`);
  }
  return tokensCss.slice(start, tokensCss.indexOf("}", start));
}

/**
 * Ivy's dark theme as plain values, read from the generated tokens.css: the
 * image is a raster, so it cannot use the custom properties themselves. The
 * values set once on :root come first, then the dark theme's colors.
 */
function darkTokens(): ReadonlyMap<string, string> {
  const values = new Map<string, string>();
  for (const text of [block(":root"), block('[data-theme="dark"]')]) {
    for (const [, name, value] of text.matchAll(
      /--ivy-([\w-]+):\s*([^;]+);/g,
    )) {
      if (name !== undefined && value !== undefined) {
        values.set(name, value.trim());
      }
    }
  }
  return values;
}

const tokens = darkTokens();
const token = (name: string) => {
  const value = tokens.get(name);
  if (value === undefined) {
    throw new Error(`tokens.css has no --ivy-${name}`);
  }
  return value;
};

/** The heading tracking, in em, as a length in pixels at a font size. */
const tracking = (size: number) =>
  Number.parseFloat(token("tracking-heading")) * size;

const fontData = (dataUrl: string) =>
  Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");

const fonts = [
  { name: "IBM Plex Sans", data: fontData(plexRegular), weight: 400 as const },
  { name: "IBM Plex Sans", data: fontData(plexSemibold), weight: 600 as const },
];

const mark = `data:image/svg+xml;base64,${Buffer.from(markSvg).toString("base64")}`;

/** The name of the top-level folder a page is in, such as Components. */
function sectionOf(url: string): string | null {
  const tree = source.getPageTree();
  const [top] =
    findPath(
      tree.children,
      (node) => node.type === "page" && node.url === url,
    ) ?? [];
  return top?.type === "folder" && typeof top.name === "string"
    ? top.name
    : null;
}

function Card({
  section,
  title,
  description,
}: {
  section: string | null;
  title: string;
  description: string | null;
}) {
  const titleSize = title.length > 32 ? 64 : 80;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box",
        padding: 80,
        backgroundColor: token("surface-canvas"),
        fontFamily: "IBM Plex Sans",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: 30,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <img src={mark} width={44} height={44} alt="" />
          <span
            style={{
              marginLeft: 16,
              fontWeight: 600,
              color: token("text-primary"),
              letterSpacing: tracking(30),
            }}
          >
            Ivy
          </span>
          {section === null ? null : (
            <span style={{ display: "flex", color: token("text-muted") }}>
              <span style={{ margin: "0 16px", color: token("stroke-strong") }}>
                /
              </span>
              {section}
            </span>
          )}
        </div>
        <span style={{ fontSize: 26, color: token("text-muted") }}>
          ivy.foster.sh
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            fontSize: titleSize,
            fontWeight: 600,
            lineHeight: 1.1,
            letterSpacing: tracking(titleSize),
            color: token("text-primary"),
            lineClamp: 2,
          }}
        >
          {title}
        </div>
        {description === null ? null : (
          <div
            style={{
              marginTop: 28,
              fontSize: 34,
              lineHeight: 1.4,
              color: token("text-secondary"),
              lineClamp: 3,
            }}
          >
            {description}
          </div>
        )}
      </div>
    </div>
  );
}

// The prerender asks for each path twice, once for its data and once for
// the file, so each image is drawn once and kept.
const rendered = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

async function draw(page: NonNullable<ReturnType<typeof source.getPage>>) {
  const svg = await satori(
    <Card
      section={sectionOf(page.url)}
      title={page.data.title}
      description={page.data.description ?? null}
    />,
    { width, height, fonts },
  );
  const png = new Resvg(svg, { fitTo: { mode: "width", value: width } })
    .render()
    .asPng();
  return new Uint8Array(png);
}

export async function loader({ params }: Route.LoaderArgs) {
  const path = /^(.+)\.png$/.exec(params["*"] ?? "")?.[1];
  const slugs = path === undefined || path === "index" ? [] : path.split("/");
  const page = path === undefined ? undefined : source.getPage(slugs);
  if (page === undefined) {
    return new Response(null, { status: 404 });
  }
  let png = rendered.get(page.url);
  if (png === undefined) {
    png = draw(page);
    rendered.set(page.url, png);
  }
  return new Response(await png, {
    headers: { "Content-Type": "image/png" },
  });
}
