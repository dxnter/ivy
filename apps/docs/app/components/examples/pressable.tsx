import { Icon, IconTile, Pressable, useToast } from "@dxnter/ui";
import {
  iconCalendar,
  iconCalendarDays,
  iconFileText,
  iconFolder,
  iconHeadphones,
  iconImage,
  iconMail,
  iconUsers,
} from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

// Pressable's examples live here, not in its page: they lay out their
// content with StyleX, which compiles TypeScript modules and not MDX.

const kinds = [
  { name: "Calendar", icon: iconCalendar },
  { name: "Files", icon: iconFolder },
  { name: "Mail", icon: iconMail },
  { name: "Photos", icon: iconImage },
  { name: "Music", icon: iconHeadphones },
  { name: "People", icon: iconUsers },
];

/** A gallery of tiles, each an icon over its name. */
export function Tiles({ disabled = false }: { disabled?: boolean }) {
  const toast = useToast();
  return (
    <div {...stylex.props(s.gallery)}>
      {kinds.map((kind) => (
        <Pressable
          key={kind.name}
          disabled={disabled}
          onClick={() => toast.add({ title: `Opened ${kind.name}` })}
          xstyle={s.tile}
        >
          <Icon icon={kind.icon} size="lg" />
          <span {...stylex.props(s.name)}>{kind.name}</span>
        </Pressable>
      ))}
    </div>
  );
}

const notes = [
  {
    title: "Planting plan",
    detail: "Beds, seeds and dates for the spring rows",
    icon: iconCalendarDays,
  },
  {
    title: "Northwind kickoff",
    detail: "Thursday, March 12, 2026",
    icon: iconFileText,
  },
];

/** Rows of a tile, a title and a line of detail. */
export function Rows() {
  const toast = useToast();
  return (
    <div {...stylex.props(s.rows)}>
      {notes.map((note) => (
        <Pressable
          key={note.title}
          onClick={() => toast.add({ title: `Opened ${note.title}` })}
          xstyle={s.row}
        >
          <IconTile icon={note.icon} size="lg" />
          <span {...stylex.props(s.text)}>
            <span {...stylex.props(s.title)}>{note.title}</span>
            <span {...stylex.props(s.detail)}>{note.detail}</span>
          </span>
        </Pressable>
      ))}
    </div>
  );
}

const s = stylex.create({
  gallery: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))",
    gap: 2,
    width: "100%",
  },
  tile: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    paddingBlock: 12,
  },
  name: { fontSize: text.smallSize, lineHeight: text.smallLeading },
  rows: { display: "flex", flexDirection: "column", gap: 2, width: "100%" },
  row: { display: "flex", alignItems: "center", gap: 12 },
  text: { display: "flex", flexDirection: "column", minWidth: 0 },
  title: { fontWeight: 500 },
  detail: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
