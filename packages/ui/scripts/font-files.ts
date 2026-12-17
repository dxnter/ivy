// Reads the few numbers a fallback face needs from a font file: units per
// em, the vertical metrics, and the advance width of each character of a
// sample at a weight, variable fonts included. TrueType and OpenType files,
// collections (.ttc) and WOFF2. Used by scripts/fonts.ts.

import { brotliDecompressSync } from "node:zlib";

export interface FontMetrics {
  /** The PostScript name, from the name table. */
  name: string;
  unitsPerEm: number;
  /** hhea's ascender, descender (as a positive number) and line gap. */
  ascent: number;
  descent: number;
  lineGap: number;
  /** The advance of a character in font units at a weight, or undefined
   * when the font has no glyph for it. */
  advance: (char: string, weight: number) => number | undefined;
}

type Tables = ReadonlyMap<string, DataView>;

const tag = (view: DataView, at: number) =>
  String.fromCodePoint(
    view.getUint8(at),
    view.getUint8(at + 1),
    view.getUint8(at + 2),
    view.getUint8(at + 3),
  );

/** The tables of one font in an sfnt file that starts at `start`. */
function sfntTables(view: DataView, start: number): Tables {
  const tables = new Map<string, DataView>();
  const count = view.getUint16(start + 4);
  for (let i = 0; i < count; i++) {
    const record = start + 12 + i * 16;
    const offset = view.getUint32(record + 8);
    const length = view.getUint32(record + 12);
    tables.set(
      tag(view, record),
      new DataView(view.buffer, view.byteOffset + offset, length),
    );
  }
  return tables;
}

// The tables WOFF2 names by index (the WOFF2 specification, 5.1).
const knownTags = [
  "cmap",
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "name",
  "OS/2",
  "post",
  "cvt ",
  "fpgm",
  "glyf",
  "loca",
  "prep",
  "CFF ",
  "VORG",
  "EBDT",
  "EBLC",
  "gasp",
  "hdmx",
  "kern",
  "LTSH",
  "PCLT",
  "VDMX",
  "vhea",
  "vmtx",
  "BASE",
  "GDEF",
  "GPOS",
  "GSUB",
  "EBSC",
  "JSTF",
  "MATH",
  "CBDT",
  "CBLC",
  "COLR",
  "CPAL",
  "SVG ",
  "sbix",
  "acnt",
  "avar",
  "bdat",
  "bloc",
  "bsln",
  "cvar",
  "fdsc",
  "feat",
  "fmtx",
  "fvar",
  "gvar",
  "hsty",
  "just",
  "lcar",
  "mort",
  "morx",
  "opbd",
  "prop",
  "trak",
  "Zapf",
  "Silf",
  "Glat",
  "Gloc",
  "Feat",
  "Sill",
];

/** The tables of a WOFF2 file. Only glyf and loca may be transformed: the
 * tables read here are stored as they are. */
function woff2Tables(view: DataView): Tables {
  const count = view.getUint16(12);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = view.getUint8(at++);
      value = value * 128 + (byte & 0x7f);
      if ((byte & 0x80) === 0) {
        return value;
      }
    }
    throw new Error("WOFF2: a number runs past five bytes");
  };
  const entries: Array<{ name: string; length: number }> = [];
  for (let i = 0; i < count; i++) {
    const flags = view.getUint8(at++);
    const index = flags & 0x3f;
    let name = knownTags[index];
    if (index === 63) {
      name = tag(view, at);
      at += 4;
    }
    const version = flags >> 6;
    const length = base128();
    const transformed =
      name === "glyf" || name === "loca" ? version !== 3 : version !== 0;
    entries.push({
      name: name ?? "",
      length: transformed ? base128() : length,
    });
    if (transformed && name === "hmtx") {
      throw new Error("WOFF2: a transformed hmtx table is not supported");
    }
  }
  const compressed = view.getUint32(20);
  const data = brotliDecompressSync(
    new Uint8Array(view.buffer, view.byteOffset + at, compressed),
  );
  const tables = new Map<string, DataView>();
  let offset = 0;
  for (const { name, length } of entries) {
    tables.set(
      name,
      new DataView(data.buffer, data.byteOffset + offset, length),
    );
    // The decompressed tables follow each other without padding.
    offset += length;
  }
  return tables;
}

function need(tables: Tables, name: string): DataView {
  const table = tables.get(name);
  if (table === undefined) {
    throw new Error(`The font has no ${name} table`);
  }
  return table;
}

function postscriptName(tables: Tables): string {
  const name = need(tables, "name");
  const count = name.getUint16(2);
  const strings = name.getUint16(4);
  for (let i = 0; i < count; i++) {
    const record = 6 + i * 12;
    const platform = name.getUint16(record);
    if (name.getUint16(record + 6) !== 6) {
      continue;
    }
    const length = name.getUint16(record + 8);
    const offset = strings + name.getUint16(record + 10);
    let text = "";
    if (platform === 3 || platform === 0) {
      for (let j = 0; j < length; j += 2) {
        text += String.fromCodePoint(name.getUint16(offset + j));
      }
    } else {
      for (let j = 0; j < length; j++) {
        text += String.fromCodePoint(name.getUint8(offset + j));
      }
    }
    return text;
  }
  return "";
}

/** Maps a code point to a glyph, from cmap format 12 or 4. */
function glyphMap(tables: Tables): (codePoint: number) => number {
  const cmap = need(tables, "cmap");
  const count = cmap.getUint16(2);
  const subtables: Array<{ format: number; at: number }> = [];
  for (let i = 0; i < count; i++) {
    const platform = cmap.getUint16(4 + i * 8);
    const encoding = cmap.getUint16(6 + i * 8);
    const at = cmap.getUint32(8 + i * 8);
    if (
      platform === 0 ||
      (platform === 3 && (encoding === 1 || encoding === 10))
    ) {
      subtables.push({ format: cmap.getUint16(at), at });
    }
  }
  const twelve = subtables.find((table) => table.format === 12);
  if (twelve !== undefined) {
    const groups = cmap.getUint32(twelve.at + 12);
    return (codePoint) => {
      for (let i = 0; i < groups; i++) {
        const group = twelve.at + 16 + i * 12;
        const first = cmap.getUint32(group);
        const last = cmap.getUint32(group + 4);
        if (codePoint >= first && codePoint <= last) {
          return cmap.getUint32(group + 8) + codePoint - first;
        }
      }
      return 0;
    };
  }
  const four = subtables.find((table) => table.format === 4);
  if (four === undefined) {
    throw new Error("The font has no Unicode cmap of format 4 or 12");
  }
  const segments = cmap.getUint16(four.at + 6) / 2;
  const ends = four.at + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const ranges = deltas + segments * 2;
  return (codePoint) => {
    for (let i = 0; i < segments; i++) {
      if (codePoint > cmap.getUint16(ends + i * 2)) {
        continue;
      }
      const start = cmap.getUint16(starts + i * 2);
      if (codePoint < start) {
        return 0;
      }
      const delta = cmap.getInt16(deltas + i * 2);
      const range = cmap.getUint16(ranges + i * 2);
      if (range === 0) {
        return (codePoint + delta) & 0xff_ff;
      }
      const glyph = cmap.getUint16(
        ranges + i * 2 + range + (codePoint - start) * 2,
      );
      return glyph === 0 ? 0 : (glyph + delta) & 0xff_ff;
    }
    return 0;
  };
}

const f2dot14 = (view: DataView, at: number) => view.getInt16(at) / 16_384;

/** The weight as fvar and avar normalize it, from -1 to 1; zero without a
 * weight axis. */
function normalizedWeight(tables: Tables, weight: number): [number, number] {
  const fvar = tables.get("fvar");
  if (fvar === undefined) {
    return [0, -1];
  }
  const axesAt = fvar.getUint16(4);
  const axisCount = fvar.getUint16(8);
  const axisSize = fvar.getUint16(10);
  for (let axis = 0; axis < axisCount; axis++) {
    const at = axesAt + axis * axisSize;
    if (tag(fvar, at) !== "wght") {
      continue;
    }
    const min = fvar.getInt32(at + 4) / 65_536;
    const fallback = fvar.getInt32(at + 8) / 65_536;
    const max = fvar.getInt32(at + 12) / 65_536;
    const clamped = Math.min(max, Math.max(min, weight));
    let value =
      clamped < fallback
        ? (clamped - fallback) / (fallback - min)
        : clamped > fallback
          ? (clamped - fallback) / (max - fallback)
          : 0;
    const avar = tables.get("avar");
    if (avar !== undefined) {
      let map = 8;
      for (let i = 0; i < axis; i++) {
        map += 2 + avar.getUint16(map) * 4;
      }
      const pairs = avar.getUint16(map);
      const from = (i: number) => f2dot14(avar, map + 2 + i * 4);
      const to = (i: number) => f2dot14(avar, map + 4 + i * 4);
      for (let i = 1; i < pairs; i++) {
        if (value <= from(i)) {
          const span = from(i) - from(i - 1);
          value =
            span === 0
              ? to(i)
              : to(i - 1) +
                ((value - from(i - 1)) / span) * (to(i) - to(i - 1));
          break;
        }
      }
    }
    return [Math.round(value * 16_384) / 16_384, axis];
  }
  return [0, -1];
}

/** How much of a region's delta applies at a coordinate on one axis
 * (OpenType's font variations overview, "Algorithm for interpolation"). */
function regionScalar(
  coordinate: number,
  start: number,
  peak: number,
  end: number,
): number {
  if (peak === 0 || start > peak || peak > end || (start < 0 && end > 0)) {
    return 1;
  }
  if (coordinate < start || coordinate > end) {
    return 0;
  }
  if (coordinate < peak) {
    return (coordinate - start) / (peak - start);
  }
  if (coordinate > peak) {
    return (end - coordinate) / (end - peak);
  }
  return 1;
}

/** HVAR's change to a glyph's advance at a weight, in font units. */
function advanceDelta(tables: Tables, glyph: number, weight: number): number {
  const hvar = tables.get("HVAR");
  const [coordinate, axis] = normalizedWeight(tables, weight);
  if (hvar === undefined || axis === -1 || coordinate === 0) {
    return 0;
  }
  const store = hvar.getUint32(4);
  const mapping = hvar.getUint32(8);
  let outer = 0;
  let inner = glyph;
  if (mapping !== 0) {
    const format = hvar.getUint8(mapping);
    const entryFormat = hvar.getUint8(mapping + 1);
    const count =
      format === 0 ? hvar.getUint16(mapping + 2) : hvar.getUint32(mapping + 2);
    const size = ((entryFormat >> 4) & 3) + 1;
    const innerBits = (entryFormat & 0xf) + 1;
    const first = mapping + (format === 0 ? 4 : 6);
    const at = first + Math.min(glyph, count - 1) * size;
    let entry = 0;
    for (let i = 0; i < size; i++) {
      entry = entry * 256 + hvar.getUint8(at + i);
    }
    outer = Math.floor(entry / 2 ** innerBits);
    inner = entry % 2 ** innerBits;
  }
  const regions = store + hvar.getUint32(store + 2);
  const axisCount = hvar.getUint16(regions);
  const data = store + hvar.getUint32(store + 8 + outer * 4);
  const itemCount = hvar.getUint16(data);
  if (inner >= itemCount) {
    return 0;
  }
  const wordCount = hvar.getUint16(data + 2);
  const long = (wordCount & 0x80_00) !== 0;
  const words = wordCount & 0x7f_ff;
  const regionCount = hvar.getUint16(data + 4);
  const wide = long ? 4 : 2;
  const narrow = long ? 2 : 1;
  const rowSize = words * wide + (regionCount - words) * narrow;
  let at = data + 6 + regionCount * 2 + inner * rowSize;
  let delta = 0;
  for (let i = 0; i < regionCount; i++) {
    const region = hvar.getUint16(data + 6 + i * 2);
    const size = i < words ? wide : narrow;
    const value =
      size === 4
        ? hvar.getInt32(at)
        : size === 2
          ? hvar.getInt16(at)
          : hvar.getInt8(at);
    at += size;
    // Every other axis, such as width, stays at its default, zero.
    let scalar = 1;
    for (let other = 0; other < axisCount; other++) {
      const record = regions + 4 + (region * axisCount + other) * 6;
      scalar *= regionScalar(
        other === axis ? coordinate : 0,
        f2dot14(hvar, record),
        f2dot14(hvar, record + 2),
        f2dot14(hvar, record + 4),
      );
    }
    delta += value * scalar;
  }
  return delta;
}

/**
 * The metrics of a font file. In a collection, `name` picks the font by its
 * PostScript name.
 */
export function readFont(bytes: Uint8Array, name?: string): FontMetrics {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = tag(view, 0);
  let tables: Tables;
  if (signature === "wOF2") {
    tables = woff2Tables(view);
  } else if (signature === "ttcf") {
    const fonts = Array.from({ length: view.getUint32(8) }, (_, i) =>
      sfntTables(view, view.getUint32(12 + i * 4)),
    );
    const found = fonts.find((font) => postscriptName(font) === name);
    if (found === undefined) {
      throw new Error(
        `No font named ${name ?? "(none)"} in the collection: ${fonts.map(postscriptName).join(", ")}`,
      );
    }
    tables = found;
  } else {
    tables = sfntTables(view, 0);
  }
  const head = need(tables, "head");
  const hhea = need(tables, "hhea");
  const hmtx = need(tables, "hmtx");
  const metricCount = hhea.getUint16(34);
  const glyphOf = glyphMap(tables);
  return {
    name: postscriptName(tables),
    unitsPerEm: head.getUint16(18),
    ascent: hhea.getInt16(4),
    descent: -hhea.getInt16(6),
    lineGap: hhea.getInt16(8),
    advance: (char, weight) => {
      const glyph = glyphOf(char.codePointAt(0) ?? 0);
      if (glyph === 0) {
        return undefined;
      }
      const base = hmtx.getUint16(Math.min(glyph, metricCount - 1) * 4);
      return base + advanceDelta(tables, glyph, weight);
    },
  };
}
