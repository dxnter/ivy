import {
  IconButton,
  Menu,
  MenuItem,
  Toggle,
  ToggleGroup,
  Toolbar,
  ToolbarSeparator,
  Tooltip,
  TooltipProvider,
  useToast,
} from "@dxnter/ui";
import {
  iconBold,
  iconEllipsis,
  iconImage,
  iconItalic,
  iconLink,
  iconPaperclip,
  iconRedo2,
  iconTextAlignCenter,
  iconTextAlignEnd,
  iconTextAlignStart,
  iconUnderline,
  iconUndo2,
} from "@dxnter/ui/icons";
import { color, radius, space, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

// Toolbar's examples live here, not in its page: the note under the toolbar
// takes its formatting from StyleX, which compiles TypeScript modules and
// not MDX.

type Align = "start" | "center" | "end";

const isAlign = (value: string | null): value is Align =>
  value === "start" || value === "center" || value === "end";

/**
 * A formatting toolbar over a note it formats: text style, alignment, a
 * link and a menu of more actions. `disabled` shows it while the note
 * cannot be edited, with its formatting still in view. The menu stays
 * enabled, since the note's text can still be copied.
 */
export function FormattingToolbar({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const toast = useToast();
  const [style, setStyle] = useState<Array<string>>(["bold"]);
  const [align, setAlign] = useState<Align>("start");
  return (
    <div {...stylex.props(s.editor)}>
      <TooltipProvider>
        <Toolbar label="Formatting">
          <ToggleGroup
            label="Text style"
            multiple
            disabled={disabled}
            value={style}
            onValueChange={setStyle}
          >
            <Tooltip content="Bold">
              <Toggle value="bold" icon={iconBold} label="Bold" />
            </Tooltip>
            <Tooltip content="Italic">
              <Toggle value="italic" icon={iconItalic} label="Italic" />
            </Tooltip>
            <Tooltip content="Underline">
              <Toggle
                value="underline"
                icon={iconUnderline}
                label="Underline"
              />
            </Tooltip>
          </ToggleGroup>
          <ToolbarSeparator />
          <ToggleGroup
            label="Alignment"
            required
            disabled={disabled}
            value={align}
            onValueChange={(value) => {
              if (isAlign(value)) {
                setAlign(value);
              }
            }}
          >
            <Tooltip content="Align start">
              <Toggle
                value="start"
                icon={iconTextAlignStart}
                label="Align start"
              />
            </Tooltip>
            <Tooltip content="Center">
              <Toggle
                value="center"
                icon={iconTextAlignCenter}
                label="Center"
              />
            </Tooltip>
            <Tooltip content="Align end">
              <Toggle value="end" icon={iconTextAlignEnd} label="Align end" />
            </Tooltip>
          </ToggleGroup>
          <ToolbarSeparator />
          <Tooltip content="Add link">
            <IconButton
              label="Add link"
              icon={iconLink}
              disabled={disabled}
              onClick={() => toast.add({ title: "Link added" })}
            />
          </Tooltip>
          <Menu
            trigger={<IconButton label="More formatting" icon={iconEllipsis} />}
          >
            <MenuItem
              disabled={disabled}
              onClick={() => {
                setStyle([]);
                setAlign("start");
              }}
            >
              Clear formatting
            </MenuItem>
            <MenuItem onClick={() => toast.add({ title: "Copied the note" })}>
              Copy text
            </MenuItem>
          </Menu>
        </Toolbar>
      </TooltipProvider>
      <p
        {...stylex.props(
          s.note,
          style.includes("bold") && s.bold,
          style.includes("italic") && s.italic,
          style.includes("underline") && s.underline,
          aligns[align],
          disabled && s.readOnly,
        )}
      >
        Seedlings ship from the Northwind greenhouse every Thursday.
      </p>
    </div>
  );
}

/**
 * A toolbar longer than a phone is wide: on a phone it scrolls sideways in
 * one line and fades at the end with more beyond it.
 */
export function LongToolbar() {
  const toast = useToast();
  const act = (title: string) => () => toast.add({ title });
  return (
    <Toolbar label="Note">
      <IconButton label="Undo" icon={iconUndo2} onClick={act("Undone")} />
      <IconButton label="Redo" icon={iconRedo2} onClick={act("Redone")} />
      <ToolbarSeparator />
      <ToggleGroup label="Text style" multiple defaultValue={["italic"]}>
        <Toggle value="bold" icon={iconBold} label="Bold" />
        <Toggle value="italic" icon={iconItalic} label="Italic" />
        <Toggle value="underline" icon={iconUnderline} label="Underline" />
      </ToggleGroup>
      <ToolbarSeparator />
      <ToggleGroup label="Alignment" required defaultValue="start">
        <Toggle value="start" icon={iconTextAlignStart} label="Align start" />
        <Toggle value="center" icon={iconTextAlignCenter} label="Center" />
        <Toggle value="end" icon={iconTextAlignEnd} label="Align end" />
      </ToggleGroup>
      <ToolbarSeparator />
      <IconButton
        label="Add link"
        icon={iconLink}
        onClick={act("Link added")}
      />
      <IconButton
        label="Add image"
        icon={iconImage}
        onClick={act("Image added")}
      />
      <IconButton
        label="Attach a file"
        icon={iconPaperclip}
        onClick={act("File attached")}
      />
    </Toolbar>
  );
}

const s = stylex.create({
  editor: {
    display: "flex",
    flexDirection: "column",
    gap: space[3],
    width: "100%",
    maxWidth: "28rem",
  },
  note: {
    margin: 0,
    padding: space[3],
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    color: color.textPrimary,
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
  },
  bold: { fontWeight: 600 },
  italic: { fontStyle: "italic" },
  underline: { textDecorationLine: "underline" },
  readOnly: { color: color.textSecondary },
});

const aligns = stylex.create({
  start: { textAlign: "start" },
  center: { textAlign: "center" },
  end: { textAlign: "end" },
});
