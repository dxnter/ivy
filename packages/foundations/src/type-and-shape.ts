// The type, size and shape options on the workbench's type page. Body text is
// fixed at 14/20 and spacing at a 4px base (docs/design/notes.md); the rest
// were judged by eye. The chosen ones become Ivy's tokens, under the --ivy-*
// names that typeAndShapeVars writes.

export const faces = {
  ibmPlexSans: {
    label: "IBM Plex Sans",
    // The fallbacks are sized to Plex in @dxnter/ui's fonts.css, so text
    // does not move when Plex arrives.
    stack:
      '"IBM Plex Sans Variable", "IBM Plex Sans Fallback", "IBM Plex Sans Fallback Roboto", "IBM Plex Sans Fallback DejaVu", system-ui, sans-serif',
    tracking: "-0.015em",
  },
  geist: {
    label: "Geist",
    stack: '"Geist Variable", system-ui, sans-serif',
    tracking: "-0.02em",
  },
  system: {
    label: "System",
    stack: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    tracking: "-0.01em",
  },
  spaceGrotesk: {
    label: "Space Grotesk",
    stack: '"Space Grotesk Variable", system-ui, sans-serif',
    tracking: "-0.01em",
  },
} as const;

export const monos = {
  geistMono: {
    label: "Geist Mono",
    stack:
      '"Geist Mono Variable", "Geist Mono Fallback", "Geist Mono Fallback Consolas", "Geist Mono Fallback Courier", ui-monospace, monospace',
  },
  jetbrains: {
    label: "JetBrains Mono",
    stack: '"JetBrains Mono Variable", ui-monospace, monospace',
  },
  plex: {
    label: "IBM Plex Mono",
    stack: '"IBM Plex Mono", ui-monospace, monospace',
  },
  system: {
    label: "System",
    stack: 'ui-monospace, "SF Mono", Menlo, monospace',
  },
} as const;

export const roles = [
  "caption",
  "small",
  "body",
  "reading",
  "title",
  "heading",
  "display",
] as const;
export type Role = (typeof roles)[number];

export const roleUse: Record<Role, string> = {
  caption: "Labels, table headers, hints",
  small: "Secondary lines, dense tables, code",
  body: "Interface text",
  reading: "Long text, dialogs",
  title: "Card and section titles",
  heading: "Page titles",
  display: "Headline numbers",
};

type Ramp = Readonly<Record<Role, readonly [size: number, leading: number]>>;

const ramp = (label: string, sizes: Ramp) => ({ label, sizes });

export const ramps = {
  tight: ramp("Tight", {
    caption: [12, 16],
    small: [13, 18],
    body: [14, 20],
    reading: [15, 24],
    title: [15, 20],
    heading: [18, 24],
    display: [22, 28],
  }),
  balanced: ramp("Balanced", {
    caption: [12, 16],
    small: [13, 18],
    body: [14, 20],
    reading: [16, 24],
    title: [16, 24],
    heading: [22, 28],
    display: [28, 36],
  }),
  open: ramp("Open", {
    caption: [12, 16],
    small: [13, 20],
    body: [14, 20],
    reading: [16, 26],
    title: [18, 26],
    heading: [26, 32],
    display: [34, 40],
  }),
} as const;

// Control heights for fine pointers, and the table row height that goes with
// them. On coarse pointers every control reaches 44px whatever is chosen here.
export const densities = {
  compact: { label: "Compact", sm: 24, md: 28, lg: 32, row: 32 },
  regular: { label: "Regular", sm: 28, md: 32, lg: 36, row: 36 },
  comfortable: { label: "Comfortable", sm: 32, md: 36, lg: 40, row: 44 },
} as const;

// Corner radii by role: a control, a card inside a page, and a frame (dialog,
// popover, the app's outer panels). Badges are always pills.
export const radii = {
  sharp: { label: "Sharp", control: 4, card: 6, frame: 8 },
  soft: { label: "Soft", control: 6, card: 10, frame: 12 },
  round: { label: "Round", control: 8, card: 12, frame: 16 },
} as const;

// Text for dense chart axes and keys, where twelve labels share a quarter
// of a screen: between 10px, too small to read comfortably, and the caption.
// Charts only; interface text starts at the caption.
export const microText = { size: 11, leading: 14 } as const;

export const spacing = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const;

export interface TypeAndShape {
  readonly face: keyof typeof faces;
  readonly mono: keyof typeof monos;
  readonly ramp: keyof typeof ramps;
  readonly density: keyof typeof densities;
  readonly radius: keyof typeof radii;
}

// The choice recorded in docs/design/decisions/0008-type-and-shape.md.
export const chosenTypeAndShape: TypeAndShape = {
  face: "ibmPlexSans",
  mono: "geistMono",
  ramp: "balanced",
  density: "regular",
  radius: "soft",
};

/** The choice as --ivy-* custom properties, without the leading dashes. */
export function typeAndShapeVars(choice: TypeAndShape): Record<string, string> {
  const face = faces[choice.face];
  const density = densities[choice.density];
  const radius = radii[choice.radius];
  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  const vars: Record<string, string> = {
    "motion-fast": "100ms",
    "motion-enter": "160ms",
    "motion-panel": "240ms",
    "motion-ease": "cubic-bezier(0.2, 0, 0, 1)",
    "font-sans": face.stack,
    "font-mono": monos[choice.mono].stack,
    "tracking-heading": face.tracking,
    "control-sm": `${density.sm}px`,
    "control-md": `${density.md}px`,
    "control-lg": `${density.lg}px`,
    row: `${density.row}px`,
    "radius-control": `${radius.control}px`,
    "radius-card": `${radius.card}px`,
    "radius-frame": `${radius.frame}px`,
    "radius-pill": "999px",
  };
  for (const role of roles) {
    const [size, leading] = ramps[choice.ramp].sizes[role];
    vars[`text-${role}-size`] = `${size}px`;
    vars[`text-${role}-leading`] = `${leading}px`;
  }
  vars["text-micro-size"] = `${microText.size}px`;
  vars["text-micro-leading"] = `${microText.leading}px`;
  for (const px of spacing) {
    vars[`space-${px / 4}`] = `${px}px`;
  }
  // oxlint-disable-next-line quality/no-known-value-widening -- a custom-property map is open by design: its names are built from scales, and the token writers take any name.
  return vars;
}

/** On coarse pointers every control reaches 44px, whatever the density. */
export const coarsePointerVars = {
  "control-sm": "44px",
  "control-md": "44px",
  "control-lg": "44px",
} as const satisfies Record<string, string>;
