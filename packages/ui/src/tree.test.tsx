import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Tree } from "./tree.tsx";
import type { TreeNode } from "./tree.tsx";

afterEach(cleanup);

const files: Array<TreeNode> = [
  {
    id: "garden",
    label: "Garden",
    children: [
      { id: "beds", label: "Beds.pdf" },
      { id: "seeds", label: "Seeds.csv" },
      {
        id: "photos",
        label: "Photos",
        children: [{ id: "march", label: "March.jpg" }],
      },
    ],
  },
  {
    id: "kitchen",
    label: "Kitchen",
    children: [{ id: "menu", label: "Menu" }],
  },
  { id: "notes", label: "Notes.txt" },
];

const item = (name: string) => screen.getByRole("treeitem", { name });
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });

describe("Tree", () => {
  it("is a tree of items with levels, sizes and positions", () => {
    render(
      <Tree aria-label="Files" items={files} defaultExpanded={["garden"]} />,
    );
    expect(screen.getByRole("tree", { name: "Files" })).toBeTruthy();
    const garden = item("Garden");
    expect(garden.getAttribute("aria-level")).toBe("1");
    expect(garden.getAttribute("aria-setsize")).toBe("3");
    expect(garden.getAttribute("aria-posinset")).toBe("1");
    expect(garden.getAttribute("aria-expanded")).toBe("true");
    const seeds = item("Seeds.csv");
    // Items are siblings in the tree, so no item's name holds its children's.
    expect(seeds.parentElement).toBe(screen.getByRole("tree"));
    expect(seeds.getAttribute("aria-level")).toBe("2");
    expect(seeds.getAttribute("aria-posinset")).toBe("2");
    expect(seeds.hasAttribute("aria-expanded")).toBe(false);
    expect(item("Kitchen").getAttribute("aria-expanded")).toBe("false");
  });

  it("renders only the rows under open nodes", () => {
    render(<Tree aria-label="Files" items={files} />);
    expect(screen.getAllByRole("treeitem")).toHaveLength(3);
    expect(screen.queryByRole("treeitem", { name: "Beds.pdf" })).toBeNull();
  });

  it("keeps one row in the tab order", () => {
    render(<Tree aria-label="Files" items={files} />);
    const tabbable = screen
      .getAllByRole("treeitem")
      .filter((row) => row.tabIndex === 0);
    expect(tabbable).toEqual([item("Garden")]);
  });

  it("moves, opens and closes with the arrow keys", () => {
    const onExpandedChange = vi.fn();
    render(
      <Tree
        aria-label="Files"
        items={files}
        onExpandedChange={onExpandedChange}
      />,
    );
    item("Garden").focus();
    press("ArrowRight");
    expect(onExpandedChange).toHaveBeenLastCalledWith(["garden"]);
    expect(item("Garden").getAttribute("aria-expanded")).toBe("true");
    press("ArrowRight");
    expect(document.activeElement).toBe(item("Beds.pdf"));
    press("ArrowDown");
    expect(document.activeElement).toBe(item("Seeds.csv"));
    press("ArrowLeft");
    expect(document.activeElement).toBe(item("Garden"));
    press("ArrowLeft");
    expect(item("Garden").getAttribute("aria-expanded")).toBe("false");
    press("End");
    expect(document.activeElement).toBe(item("Notes.txt"));
    press("Home");
    expect(document.activeElement).toBe(item("Garden"));
    expect(item("Garden").tabIndex).toBe(0);
  });

  it("moves to the next label that starts with the typed letters", () => {
    render(<Tree aria-label="Files" items={files} />);
    item("Garden").focus();
    press("k");
    expect(document.activeElement).toBe(item("Kitchen"));
    press("i");
    expect(document.activeElement).toBe(item("Kitchen"));
  });

  it("opens every sibling with *", () => {
    render(<Tree aria-label="Files" items={files} />);
    item("Notes.txt").focus();
    press("*");
    expect(item("Garden").getAttribute("aria-expanded")).toBe("true");
    expect(item("Kitchen").getAttribute("aria-expanded")).toBe("true");
  });

  it("opens and closes a node from its chevron or, with no selection, its row", () => {
    const { container } = render(<Tree aria-label="Files" items={files} />);
    fireEvent.click(screen.getByText("Garden"));
    expect(item("Garden").getAttribute("aria-expanded")).toBe("true");
    const chevron = container.querySelector('[role="treeitem"] [aria-hidden]');
    fireEvent.click(chevron ?? document.body);
    expect(item("Garden").getAttribute("aria-expanded")).toBe("false");
  });

  it("selects one node in single mode", () => {
    const onSelectedChange = vi.fn();
    const { container } = render(
      <Tree
        aria-label="Files"
        items={files}
        selectionMode="single"
        defaultExpanded={["garden"]}
        onSelectedChange={onSelectedChange}
      />,
    );
    expect(item("Beds.pdf").getAttribute("aria-selected")).toBe("false");
    fireEvent.click(screen.getByText("Beds.pdf"));
    expect(onSelectedChange).toHaveBeenLastCalledWith(["beds"]);
    expect(item("Beds.pdf").getAttribute("aria-selected")).toBe("true");
    item("Seeds.csv").focus();
    press("Enter");
    expect(onSelectedChange).toHaveBeenLastCalledWith(["seeds"]);
    expect(item("Beds.pdf").getAttribute("aria-selected")).toBe("false");
    // A click on a parent's chevron closes it and leaves the selection.
    const chevron = container.querySelector('[role="treeitem"] [aria-hidden]');
    fireEvent.click(chevron ?? document.body);
    expect(item("Garden").getAttribute("aria-expanded")).toBe("false");
    expect(item("Garden").getAttribute("aria-selected")).toBe("false");
    expect(onSelectedChange).toHaveBeenCalledTimes(2);
  });

  it("starts the tab order on the selected node", () => {
    render(
      <Tree
        aria-label="Files"
        items={files}
        selectionMode="single"
        defaultSelected={["kitchen"]}
      />,
    );
    expect(item("Kitchen").tabIndex).toBe(0);
    expect(item("Garden").tabIndex).toBe(-1);
  });

  it("checks a parent's loaded nodes, and shows it mixed when some are", () => {
    const onSelectedChange = vi.fn();
    render(
      <Tree
        aria-label="Files"
        items={files}
        selectionMode="multiple"
        defaultExpanded={["garden", "photos"]}
        onSelectedChange={onSelectedChange}
      />,
    );
    expect(screen.getByRole("tree").getAttribute("aria-multiselectable")).toBe(
      "true",
    );
    fireEvent.click(screen.getByText("Garden"));
    expect(onSelectedChange).toHaveBeenLastCalledWith(
      expect.arrayContaining(["garden", "beds", "seeds", "photos", "march"]),
    );
    expect(item("March.jpg").getAttribute("aria-checked")).toBe("true");
    item("Seeds.csv").focus();
    press(" ");
    expect(item("Seeds.csv").getAttribute("aria-checked")).toBe("false");
    expect(item("Garden").getAttribute("aria-checked")).toBe("mixed");
    expect(onSelectedChange.mock.lastCall?.[0]).not.toContain("garden");
    // A mixed parent checks everything under it.
    fireEvent.click(screen.getByText("Garden"));
    expect(item("Garden").getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByText("Garden"));
    expect(item("Garden").getAttribute("aria-checked")).toBe("false");
    expect(onSelectedChange).toHaveBeenLastCalledWith([]);
  });

  it("keeps a controlled selection and expansion", () => {
    render(
      <Tree
        aria-label="Files"
        items={files}
        selectionMode="multiple"
        selected={["beds"]}
        expanded={["garden"]}
      />,
    );
    fireEvent.click(screen.getByText("Seeds.csv"));
    expect(item("Seeds.csv").getAttribute("aria-checked")).toBe("false");
    expect(item("Garden").getAttribute("aria-checked")).toBe("mixed");
    item("Garden").focus();
    press("ArrowLeft");
    expect(item("Garden").getAttribute("aria-expanded")).toBe("true");
  });

  it("does not select, check or open a disabled node or the nodes under it", () => {
    const onSelectedChange = vi.fn();
    const items: Array<TreeNode> = [
      {
        id: "archive",
        label: "Archive",
        disabled: true,
        children: [{ id: "old", label: "Old" }],
      },
      { id: "current", label: "Current" },
    ];
    render(
      <Tree
        aria-label="Files"
        items={items}
        selectionMode="multiple"
        defaultExpanded={["archive"]}
        onSelectedChange={onSelectedChange}
      />,
    );
    expect(item("Archive").getAttribute("aria-disabled")).toBe("true");
    expect(item("Old").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(screen.getByText("Old"));
    item("Archive").focus();
    press(" ");
    press("ArrowLeft");
    expect(onSelectedChange).not.toHaveBeenCalled();
    expect(item("Archive").getAttribute("aria-expanded")).toBe("true");
  });

  it("loads children on first open, with a loading row", async () => {
    let resolve: (nodes: Array<TreeNode>) => void = () => {};
    const getChildren = vi.fn(
      () =>
        new Promise<Array<TreeNode>>((done) => {
          resolve = done;
        }),
    );
    render(
      <Tree
        aria-label="Projects"
        items={[{ id: "northwind", label: "Northwind", hasChildren: true }]}
        getChildren={getChildren}
      />,
    );
    item("Northwind").focus();
    press("ArrowRight");
    expect(screen.getByText("Loading…")).toBeTruthy();
    await act(async () => {
      resolve([{ id: "brief", label: "Brief" }]);
      await Promise.resolve();
    });
    expect(item("Brief").getAttribute("aria-level")).toBe("2");
    expect(screen.queryByText("Loading…")).toBeNull();
    press("ArrowLeft");
    press("ArrowRight");
    expect(getChildren).toHaveBeenCalledTimes(1);
  });

  it("shows an error row that tries again", async () => {
    const getChildren = vi
      .fn<(node: TreeNode) => Promise<Array<TreeNode>>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([{ id: "brief", label: "Brief" }]);
    render(
      <Tree
        aria-label="Projects"
        items={[{ id: "northwind", label: "Northwind", hasChildren: true }]}
        defaultExpanded={["northwind"]}
        getChildren={getChildren}
      />,
    );
    const failed = await screen.findByRole("treeitem", {
      name: "Could not load. Try again",
    });
    item("Northwind").focus();
    press("ArrowRight");
    expect(document.activeElement).toBe(failed);
    press("Enter");
    expect(await screen.findByRole("treeitem", { name: "Brief" })).toBeTruthy();
    expect(getChildren).toHaveBeenCalledTimes(2);
  });

  it("checks children that load under a checked parent", async () => {
    const onSelectedChange = vi.fn();
    render(
      <Tree
        aria-label="Projects"
        items={[{ id: "northwind", label: "Northwind", hasChildren: true }]}
        selectionMode="multiple"
        defaultSelected={["northwind"]}
        getChildren={() =>
          Promise.resolve([
            { id: "brief", label: "Brief" },
            { id: "budget", label: "Budget" },
          ])
        }
        onSelectedChange={onSelectedChange}
      />,
    );
    fireEvent.click(
      screen.getByRole("treeitem").querySelector("[aria-hidden]") ??
        document.body,
    );
    await waitFor(() =>
      expect(item("Budget").getAttribute("aria-checked")).toBe("true"),
    );
    expect(item("Northwind").getAttribute("aria-checked")).toBe("true");
    expect(onSelectedChange).toHaveBeenLastCalledWith(
      expect.arrayContaining(["northwind", "brief", "budget"]),
    );
  });

  it("treats children that load empty as a leaf", async () => {
    render(
      <Tree
        aria-label="Projects"
        items={[{ id: "northwind", label: "Northwind", hasChildren: true }]}
        defaultExpanded={["northwind"]}
        getChildren={() => Promise.resolve([])}
      />,
    );
    await waitFor(() =>
      expect(item("Northwind").hasAttribute("aria-expanded")).toBe(false),
    );
  });

  it("shows its empty content with no items", () => {
    render(<Tree aria-label="Files" items={[]} empty="No files yet." />);
    expect(screen.queryByRole("tree")).toBeNull();
    expect(screen.getByText("No files yet.")).toBeTruthy();
  });
});
