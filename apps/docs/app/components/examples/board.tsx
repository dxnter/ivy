import {
  Avatar,
  Badge,
  Board,
  Card,
  CardBody,
  CardHeader,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
} from "@dxnter/ui";
import type { BoardCardParts, BoardColumn } from "@dxnter/ui";
import { iconEllipsis } from "@dxnter/ui/icons";
import { font, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

// Board's examples live here, not in its page, so their fixtures are typed
// and the board can be given a height.

export interface Task {
  id: string;
  title: string;
  area: string;
  owner: string;
}

const task = (id: string, title: string, area: string, owner: string) => ({
  id,
  title,
  area,
  owner,
});

export const tasks: ReadonlyArray<BoardColumn<Task>> = [
  {
    id: "todo",
    title: "To do",
    items: [
      task("NW-14", "Write the onboarding emails", "Email", "Ana Lima"),
      task("NW-17", "Add gift cards to checkout", "Checkout", "Theo Park"),
      task("NW-19", "Compare three shipping rates", "Shipping", "Mara Quill"),
      task("NW-21", "Plan the spring sale banners", "Design", "Ines Okafor"),
      task("NW-22", "Translate the size guide", "Content", "Jonah Reyes"),
      task("NW-24", "Audit the image alt text", "Content", "Ana Lima"),
    ],
  },
  {
    id: "doing",
    title: "In progress",
    items: [
      task("NW-11", "Redesign the order summary", "Design", "Ines Okafor"),
      task("NW-12", "Show stock on product pages", "Catalog", "Theo Park"),
    ],
  },
  { id: "review", title: "In review", items: [] },
  {
    id: "done",
    title: "Done",
    items: [
      task("NW-8", "Move receipts to the new template", "Email", "Mara Quill"),
      task("NW-9", "Fix the coupon field on phones", "Checkout", "Jonah Reyes"),
    ],
  },
];

/** The card a board draws for one task: a Card with its menu and grip. */
export function TaskCard({
  task: { id, title, area, owner },
  card: { handle, moves },
}: {
  task: Task;
  card: BoardCardParts;
}) {
  return (
    <Card as="article" padding="sm">
      <CardHeader
        title={title}
        level={2}
        actions={
          <>
            <Menu
              align="end"
              trigger={
                <IconButton label={`${title} actions`} icon={iconEllipsis} />
              }
            >
              {moves}
              <MenuSeparator />
              <MenuItem>Edit</MenuItem>
              <MenuItem tone="danger">Delete</MenuItem>
            </Menu>
            {handle}
          </>
        }
      />
      <CardBody xstyle={s.detail}>
        <span {...stylex.props(s.key)}>{id}</span>
        <Badge size="sm">{area}</Badge>
        <Avatar name={owner} size="xs" xstyle={s.owner} />
      </CardBody>
    </Card>
  );
}

/** A board of Northwind's tasks that keeps its own columns. */
export function TaskBoard({
  initial = tasks,
  disabled = false,
  label = "Northwind tasks",
}: {
  initial?: ReadonlyArray<BoardColumn<Task>>;
  disabled?: boolean;
  label?: string;
}) {
  const [columns, setColumns] = useState(initial);
  return (
    <Board
      label={label}
      columns={columns}
      getKey={(item) => item.id}
      getLabel={(item) => item.title}
      onMove={setColumns}
      disabled={disabled}
      renderCard={(item, card) => <TaskCard task={item} card={card} />}
      xstyle={s.board}
    />
  );
}

const s = stylex.create({
  board: { height: 520 },
  detail: { display: "flex", alignItems: "center", gap: 8 },
  key: {
    fontFamily: font.mono,
    fontSize: text.captionSize,
    lineHeight: text.captionLeading,
  },
  owner: { marginInlineStart: "auto" },
});
