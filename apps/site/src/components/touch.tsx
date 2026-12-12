import {
  Button,
  ContextMenu,
  IconButton,
  MenuItem,
  MenuSeparator,
  useToast,
} from "@dxnter/ui";
import {
  iconBookmark,
  iconEllipsis,
  iconPencil,
  iconTrash2,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { Section } from "../workbench.tsx";
import { Rules, Themes } from "./frame.tsx";

// Touch behavior: press feedback without sticky hover, and a long press for
// an item's actions. The whole phone app, with the tab bar, pushed pages and
// the pull stretch, is on its own page at /phone. Every name is invented.

const notes = [
  { id: "a", title: "Garden plan", detail: "Edited 2 hours ago", hue: 140 },
  {
    id: "b",
    title: "Spring reading list",
    detail: "Edited yesterday",
    hue: 30,
  },
  { id: "c", title: "Kitchen measurements", detail: "Edited Monday", hue: 230 },
];

export function TouchSections() {
  return (
    <>
      <Section
        title="Press and hover"
        note="Hover answers only a pointer that really hovers; on a touch screen a tap leaves no hover behind, and the press itself shows at once. Try it on a phone, or with touch emulation."
      >
        <Themes>
          <div {...stylex.props(s.row)}>
            <Button variant="primary">Save</Button>
            <Button>Cancel</Button>
            <Button variant="ghost">Skip</Button>
            <IconButton label="More" icon={iconEllipsis} />
          </div>
        </Themes>
        <Rules
          rules={[
            "Every hover style sits behind media.hover, (hover: hover) and (pointer: fine), from @dxnter/ui/media.stylex.",
            "The same change answers :active, so a finger sees its press.",
            "base.css turns off the gray tap flash, text selection in the interface, and image and link dragging under a finger.",
          ]}
        />
      </Section>

      <Section
        title="Context menu"
        note="Hold an item on a touch screen for its actions, right click it, or use its button. A long press vibrates where the device can, and the tap it leaves behind opens nothing; the next tap on an item works."
      >
        <Themes>
          <LongPressList />
        </Themes>
        <Rules
          rules={[
            "Give every item a visible button too: a long press is a shortcut, not the only way in.",
            "The menu opens beside the button, or beside the item without one; a right click opens at the pointer.",
            "The phone app at /phone shows it in place, with the tab bar, pushed pages and the pull stretch.",
          ]}
        />
      </Section>
    </>
  );
}

function LongPressList() {
  const toast = useToast();
  return (
    <div {...stylex.props(s.list)}>
      {notes.map((note) => (
        <ContextMenu
          key={note.id}
          xstyle={s.item}
          trigger={
            <IconButton
              label={`More for ${note.title}`}
              icon={iconEllipsis}
              size="sm"
              xstyle={s.more}
            />
          }
          items={
            <>
              <MenuItem
                icon={iconPencil}
                onClick={() => toast.add({ title: `Renaming ${note.title}` })}
              >
                Rename
              </MenuItem>
              <MenuItem
                icon={iconBookmark}
                onClick={() => toast.add({ title: `Pinned ${note.title}` })}
              >
                Pin
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={iconTrash2}
                tone="danger"
                onClick={() => toast.add({ title: `Deleted ${note.title}` })}
              >
                Delete
              </MenuItem>
            </>
          }
        >
          <Button
            variant="ghost"
            onClick={() => toast.add({ title: `Opened ${note.title}` })}
            xstyle={s.open}
          >
            <span {...stylex.props(s.openRow)}>
              <span
                aria-hidden="true"
                {...stylex.props(s.swatch)}
                // oxlint-disable-next-line ivy/color-literal -- fixture artwork, not interface color
                style={{ backgroundColor: `oklch(0.72 0.12 ${note.hue})` }}
              />
              <span {...stylex.props(s.text)}>
                <span {...stylex.props(s.title)}>{note.title}</span>
                <span {...stylex.props(s.detail)}>{note.detail}</span>
              </span>
            </span>
          </Button>
        </ContextMenu>
      ))}
    </div>
  );
}

const s = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  list: { display: "flex", flexDirection: "column", gap: 4 },
  item: { borderRadius: radius.card },
  // A ghost button as tall as its row, its content at the start, with room
  // at the end for the item's own button.
  open: {
    width: "100%",
    height: "auto",
    justifyItems: "start",
    paddingBlock: 8,
    paddingInline: "8px 48px",
    borderRadius: radius.card,
    color: color.textPrimary,
    whiteSpace: "normal",
    textAlign: "start",
  },
  openRow: { display: "flex", alignItems: "center", gap: 12, minWidth: 0 },
  swatch: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: radius.control,
  },
  text: { display: "flex", flexDirection: "column", minWidth: 0 },
  title: { fontWeight: 500 },
  detail: {
    fontWeight: 400,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  more: {
    position: "absolute",
    top: "50%",
    insetInlineEnd: 8,
    transform: "translateY(-50%)",
  },
});
