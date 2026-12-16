import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CommentThread } from "./comment-thread.tsx";
import type { CommentPerson, ThreadComment } from "./comment-thread.tsx";

afterEach(cleanup);

// A design review of a tile layout, between three invented people.
const ana: CommentPerson = { id: "ana", name: "Ana Lima" };
const theo: CommentPerson = { id: "theo", name: "Theo Park" };
const mira: CommentPerson = { id: "mira", name: "Mira Sol" };
const people = [ana, theo, mira];

const comments: Array<ThreadComment> = [
  {
    id: "1",
    author: ana,
    createdAt: "2026-03-10T12:00:00Z",
    text: "Can the tiles keep their height?\n@Theo Park the row looks right.",
  },
  {
    id: "2",
    author: theo,
    createdAt: "2026-03-10T13:20:00Z",
    text: "Agreed. I matched the badge to the rows.",
    edited: true,
  },
];

const now = "2026-03-10T14:00:00Z";

function textbox(name: RegExp | string) {
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name });
}

/** Types into a field with the caret at the end, as a person would. */
function type(field: HTMLTextAreaElement, value: string) {
  fireEvent.change(field, { target: { value } });
  field.setSelectionRange(value.length, value.length);
  fireEvent.select(field);
}

describe("CommentThread", () => {
  it("lists each comment with its author, time, text and edited marker", () => {
    render(
      <CommentThread
        comments={comments}
        people={people}
        now={now}
        locale="en-US"
      />,
    );
    const list = screen.getByRole("list", { name: "Comments" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]?.getAttribute("aria-labelledby")).toBeTruthy();
    expect(items[0]?.textContent).toContain("Ana Lima2h ago");
    expect(items[1]?.textContent).toContain("40m ago");
    expect(items[1]?.textContent).toContain("· edited");
    const time = items[0]?.querySelector("time");
    expect(time?.getAttribute("dateTime")).toBe("2026-03-10T12:00:00Z");
    expect(time?.textContent).toContain("Tuesday, March 10, 2026");
  });

  it("emphasizes a mention of a known person and keeps line breaks", () => {
    render(<CommentThread comments={comments} people={people} now={now} />);
    const mention = screen.getByText("@Theo Park");
    expect(mention.tagName).toBe("SPAN");
    expect(mention.parentElement?.textContent).toBe(comments[0]?.text);
  });

  it("says when there are no comments yet", () => {
    render(<CommentThread comments={[]} onReply={() => {}} />);
    expect(screen.getByText("No comments yet")).toBeTruthy();
    expect(textbox(/Reply/)).toBeTruthy();
  });

  it("holds the room of the comments while they load", () => {
    render(<CommentThread comments={[]} loading={2} />);
    const group = screen.getByRole("group", { name: "Loading comments" });
    expect(group.getAttribute("aria-busy")).toBe("true");
    expect(group.children).toHaveLength(2);
  });

  it("sends a reply with Cmd or Ctrl and Enter, naming who it mentions", async () => {
    const onReply = vi.fn();
    render(
      <CommentThread comments={comments} people={people} onReply={onReply} />,
    );
    const field = textbox(/Reply/);
    const reply = screen.getByRole<HTMLButtonElement>("button", {
      name: "Reply",
    });
    expect(reply.disabled).toBe(true);
    type(field, "Thanks @Mira Sol, shipping it.");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onReply).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: "Enter", ctrlKey: true });
    await waitFor(() =>
      expect(onReply).toHaveBeenCalledWith("Thanks @Mira Sol, shipping it.", [
        mira,
      ]),
    );
    await waitFor(() => expect(field.value).toBe(""));
  });

  it("keeps the reply busy while it posts, and the text when it fails", async () => {
    let fail: (error: Error) => void = () => {};
    const onReply = () =>
      new Promise<void>((_, reject) => {
        fail = reject;
      });
    render(<CommentThread comments={comments} onReply={onReply} />);
    const field = textbox(/Reply/);
    type(field, "Looks good.");
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(field.readOnly).toBe(true));
    fail(new Error("Could not post the reply."));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Could not post the reply.",
    );
    expect(field.value).toBe("Looks good.");
    expect(field.readOnly).toBe(false);
    expect(field.getAttribute("aria-invalid")).toBe("true");
  });

  it("lists people after an @ and puts the picked one in the text", async () => {
    render(
      <CommentThread comments={comments} people={people} onReply={() => {}} />,
    );
    const field = textbox(/Reply/);
    field.focus();
    type(field, "Over to @th");
    const list = await screen.findByRole("listbox", { name: "People" });
    const options = within(list).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "TPTheo Park",
    ]);
    expect(field.getAttribute("aria-activedescendant")).toBe(options[0]?.id);
    fireEvent.keyDown(field, { key: "Enter" });
    expect(field.value).toBe("Over to @Theo Park ");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(document.activeElement).toBe(field);
  });

  it("moves through the people with the arrow keys and closes on Escape", async () => {
    render(
      <CommentThread comments={comments} people={people} onReply={() => {}} />,
    );
    const field = textbox(/Reply/);
    field.focus();
    type(field, "@");
    const options = within(await screen.findByRole("listbox")).getAllByRole(
      "option",
    );
    expect(options).toHaveLength(3);
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field.getAttribute("aria-activedescendant")).toBe(options[1]?.id);
    fireEvent.keyDown(field, { key: "ArrowUp" });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(field.getAttribute("aria-activedescendant")).toBe(options[2]?.id);
    fireEvent.keyDown(field, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(field.value).toBe("@");
  });

  it("edits a comment of the reader's own from its menu", async () => {
    const onEdit = vi.fn();
    render(
      <CommentThread
        comments={comments}
        canEdit={(comment) => comment.author.id === "ana"}
        onEdit={onEdit}
        onDelete={() => {}}
      />,
    );
    // Only Ana's comment has a menu.
    const menus = screen.getAllByRole("button", { name: "Comment actions" });
    expect(menus).toHaveLength(1);
    fireEvent.click(menus[0] as HTMLElement);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const field = await screen.findByRole<HTMLTextAreaElement>("textbox", {
      name: "Edit comment",
    });
    await waitFor(() => expect(document.activeElement).toBe(field));
    type(field, "Can the tiles keep their height?");
    fireEvent.keyDown(field, { key: "Enter", metaKey: true });
    await waitFor(() =>
      expect(onEdit).toHaveBeenCalledWith(
        comments[0],
        "Can the tiles keep their height?",
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Edit comment" }),
      ).toBeNull(),
    );
  });

  it("puts the comment back on Escape while editing", async () => {
    const onEdit = vi.fn();
    render(
      <CommentThread
        comments={comments}
        canEdit={() => true}
        onEdit={onEdit}
      />,
    );
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Comment actions",
      })[1] as HTMLElement,
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const field = await screen.findByRole("textbox", { name: "Edit comment" });
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Edit comment" })).toBeNull();
    expect(screen.getByText(comments[1]?.text ?? "")).toBeTruthy();
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("asks before it deletes a comment", async () => {
    const onDelete = vi.fn();
    render(
      <CommentThread
        comments={comments}
        canEdit={() => true}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Comment actions",
      })[0] as HTMLElement,
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete this comment?",
    });
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(comments[0]));
  });

  it("resolves, and folds a resolved thread into a line that opens", async () => {
    const onResolve = vi.fn();
    const { rerender } = render(
      <CommentThread
        comments={comments}
        onReply={() => {}}
        onResolve={onResolve}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Resolve" }));
    await waitFor(() => expect(onResolve).toHaveBeenCalledOnce());
    rerender(
      <CommentThread
        comments={comments}
        onReply={() => {}}
        onResolve={onResolve}
        resolvedBy={ana}
      />,
    );
    const line = screen.getByRole("button", {
      name: "Resolved by Ana Lima · 2 comments",
    });
    expect(line.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(line);
    expect(line.getAttribute("aria-expanded")).toBe("true");
    const list = screen.getByRole("list", { name: "Comments" });
    expect(line.getAttribute("aria-controls")).toBe(list.id);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  });

  it("renders dates on a server and words once in the browser", () => {
    const html = renderToString(
      <CommentThread comments={comments} locale="en-US" />,
    );
    expect(html).toContain("Mar 10, 2026");
    expect(html).not.toContain("ago");
  });
});
