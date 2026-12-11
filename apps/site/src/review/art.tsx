import { color } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";

// Invented artwork for fixtures: soft fields of the data palette, so a card
// or an image frame has a picture without any real photograph.

const hues = [
  color.data1,
  color.data2,
  color.data3,
  color.data4,
  color.data5,
  color.data6,
] as const;

/** A field of one palette hue drifting into the next. */
export function artwork(index: number): string {
  const a = hues[index % hues.length];
  const b = hues[(index + 2) % hues.length];
  return `radial-gradient(120% 90% at 20% 10%, color-mix(in oklab, ${a} 70%, ${color.surfaceCanvas}), transparent 70%), linear-gradient(135deg, color-mix(in oklab, ${b} 55%, ${color.surfaceSunken}), color-mix(in oklab, ${a} 35%, ${color.surfaceSunken}))`;
}

/** A block of artwork filling its frame. Decorative: it carries no meaning. */
export function Artwork({ index }: { index: number }) {
  return <div aria-hidden="true" {...stylex.props(s.art(artwork(index)))} />;
}

// Pictures to load, upload and preview: a field, two hills and a sun drawn
// on a canvas in the palette's own colors, read from the page's tokens.

function token(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

/** A drawn landscape as an image file of the type asked for. */
export function paintPicture(
  index: number,
  { width = 960, height = 720, type = "image/jpeg" } = {},
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return Promise.reject(new Error("No canvas"));
  }
  const hue = (n: number) => token(`--ivy-data-${((index + n) % 6) + 1}`);
  const ground = token("--ivy-surface-canvas");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);
  // Sky: the first hue, fading down.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, hue(0));
  sky.addColorStop(1, ground);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun.
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = hue(3);
  ctx.beginPath();
  ctx.arc(
    width * (0.25 + (index % 3) * 0.2),
    height * 0.3,
    height * 0.11,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // Two hills.
  for (const [n, top, alpha] of [
    [1, 0.55, 0.75],
    [2, 0.7, 1],
  ] as const) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hue(n);
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * top);
    ctx.bezierCurveTo(
      width * 0.3,
      height * (top - 0.18),
      width * 0.6,
      height * (top + 0.12),
      width,
      height * (top - 0.06),
    );
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No picture"))),
      type,
      0.86,
    );
  });
}

/** A drawn landscape as a File with the name given. */
export async function pictureFile(index: number, name: string): Promise<File> {
  const type = name.endsWith(".png") ? "image/png" : "image/jpeg";
  const blob = await paintPicture(index, { type });
  return new File([blob], name, { type });
}

/** A URL for a drawn landscape, released when the component goes. */
export function usePicture(index: number, type = "image/jpeg"): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    let made: string | null = null;
    void paintPicture(index, { type }).then((blob) => {
      if (!live) {
        return;
      }
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) {
        URL.revokeObjectURL(made);
      }
    };
  }, [index, type]);
  return url;
}

const s = stylex.create({
  art: (background: string) => ({
    width: "100%",
    height: "100%",
    minHeight: 0,
    backgroundImage: background,
  }),
});
