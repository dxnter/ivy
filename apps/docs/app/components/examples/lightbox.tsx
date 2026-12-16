import { Image, Lightbox, Pressable } from "@dxnter/ui";
import type { LightboxItem } from "@dxnter/ui";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";

// Lightbox's examples live here, not in its page: the gallery lays out its
// thumbnails with StyleX, which compiles TypeScript modules and not MDX.
// The pictures are invented scenes drawn as SVG from the data palette in
// the browser, since the repository holds no photographs.

const scenes = [
  { title: "Seed trays", caption: "Seed trays on the north bench, week 2." },
  { title: "Bean rows", caption: "Runner beans along the east fence." },
  {
    title: "Potting shed",
    caption: "The potting shed after the spring clean.",
  },
  { title: "Glasshouse", caption: "Tomatoes and peppers in the glasshouse." },
  { title: "Herb spiral", caption: "The herb spiral by the back gate." },
  { title: "Compost bays", caption: "Three compost bays, turned in March." },
];

/** A scene of color fields with its name, as an SVG data URL. */
function scene(index: number, title: string, portrait: boolean): string {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  const hue = (n: number) => token(`--ivy-data-${((index + n) % 6) + 1}`);
  const w = portrait ? 720 : 1200;
  const h = portrait ? 960 : 800;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="${token("--ivy-surface-canvas")}"/>`,
    `<rect width="${w}" height="${h}" fill="${hue(0)}" opacity="0.4"/>`,
    `<circle cx="${w * (0.25 + (index % 3) * 0.22)}" cy="${h * 0.28}" r="${h * 0.1}" fill="${hue(3)}"/>`,
    `<path d="M0 ${h * 0.62}Q${w * 0.3} ${h * 0.44} ${w * 0.6} ${h * 0.62}T${w} ${h * 0.58}V${h}H0Z" fill="${hue(1)}" opacity="0.85"/>`,
    `<path d="M0 ${h * 0.82}Q${w * 0.45} ${h * 0.64} ${w} ${h * 0.8}V${h}H0Z" fill="${hue(2)}"/>`,
    `<text x="${w / 2}" y="${h * 0.93}" text-anchor="middle" font-family="sans-serif" font-size="${h * 0.05}" font-weight="600" fill="${token("--ivy-text-primary")}">${title}</text>`,
    `</svg>`,
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** The scenes as pictures, drawn once the page runs in the browser. */
function usePictures(): ReadonlyArray<LightboxItem> | null {
  const [items, setItems] = useState<ReadonlyArray<LightboxItem> | null>(null);
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the scenes read the theme's colors, which only the browser has
    setItems(
      scenes.map((each, index) => ({
        src: scene(index, each.title, index === 2),
        alt: each.title,
        caption: each.caption,
      })),
    );
  }, []);
  return items;
}

/**
 * A grid of thumbnails, each opening the lightbox at its picture. With
 * `broken`, the third picture fails to load.
 */
export function Gallery({ broken = false }: { broken?: boolean }) {
  const pictures = usePictures();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const items =
    pictures === null
      ? null
      : broken
        ? pictures.map((each, at) =>
            at === 2 ? { ...each, src: "data:image/svg+xml,missing" } : each,
          )
        : pictures;
  return (
    <>
      <ul
        aria-label={broken ? "Garden photos, one missing" : "Garden photos"}
        {...stylex.props(s.grid)}
      >
        {scenes.map((each, at) => (
          <li key={each.title} {...stylex.props(s.cell)}>
            <Pressable
              aria-label={`Open ${each.title}`}
              onClick={() => {
                setIndex(at);
                setOpen(true);
              }}
              xstyle={s.tile}
            >
              {items === null ? (
                <Image
                  src="pending"
                  alt=""
                  aspectRatio="1 / 1"
                  radius="control"
                  renderImage={() => null}
                />
              ) : (
                <Image
                  src={items[at]?.src ?? null}
                  alt=""
                  aspectRatio="1 / 1"
                  radius="control"
                />
              )}
            </Pressable>
          </li>
        ))}
      </ul>
      {items !== null && (
        <Lightbox
          label={broken ? "Garden photos, one missing" : "Garden photos"}
          items={items}
          open={open}
          onOpenChange={setOpen}
          index={index}
          onIndexChange={setIndex}
        />
      )}
    </>
  );
}

const s = stylex.create({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))",
    gap: 8,
    margin: 0,
    padding: 0,
    listStyle: "none",
    width: "100%",
  },
  cell: { display: "flex", minWidth: 0 },
  tile: { width: "100%", padding: 0 },
});
