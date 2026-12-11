import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Column, DataTable } from "./data-table.tsx";

afterEach(cleanup);

interface Job {
  id: string;
  name: string;
  runs: number;
  paused?: boolean;
}

const jobs: Job[] = [
  { id: "a", name: "Search index", runs: 18330 },
  { id: "b", name: "Atlas migration", runs: 1204 },
  { id: "c", name: "billing export", runs: 97 },
  { id: "d", name: "Weekly digest", runs: 52, paused: true },
];

const columns: Column<Job>[] = [
  { key: "name", header: "Job", sortable: true },
  { key: "runs", header: "Runs", numeric: true, sortable: true },
];

const firstColumn = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelectorAll("td")[0]?.textContent);

describe("DataTable", () => {
  it("renders a named table with column headers and rows", () => {
    render(
      <DataTable
        aria-label="Jobs"
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
      />,
    );
    expect(screen.getByRole("region", { name: "Jobs" })).toBeTruthy();
    expect(
      screen.getAllByRole("columnheader").map((h) => h.textContent),
    ).toEqual(["Job", "Runs"]);
    expect(screen.getAllByRole("row")).toHaveLength(5);
  });

  it("sorts text ascending first, then descending, then as given", () => {
    const onSortChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        onSortChange={onSortChange}
      />,
    );
    const button = screen.getByRole("button", { name: "Job" });
    fireEvent.click(button);
    expect(firstColumn()).toEqual([
      "Atlas migration",
      "billing export",
      "Search index",
      "Weekly digest",
    ]);
    expect(
      screen.getAllByRole("columnheader")[0]?.getAttribute("aria-sort"),
    ).toBe("ascending");
    fireEvent.click(button);
    expect(firstColumn()[0]).toBe("Weekly digest");
    fireEvent.click(button);
    expect(firstColumn()[0]).toBe("Search index");
    expect(onSortChange).toHaveBeenLastCalledWith(null);
  });

  it("sorts numbers largest first", () => {
    render(<DataTable columns={columns} rows={jobs} getRowId={(j) => j.id} />);
    fireEvent.click(screen.getByRole("button", { name: "Runs" }));
    expect(firstColumn()).toEqual([
      "Search index",
      "Atlas migration",
      "billing export",
      "Weekly digest",
    ]);
  });

  it("leaves rows in order when sorting is manual", () => {
    const onSortChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        manualSort
        onSortChange={onSortChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Job" }));
    expect(onSortChange).toHaveBeenCalledWith({
      key: "name",
      direction: "ascending",
    });
    expect(firstColumn()[0]).toBe("Search index");
  });

  it("selects rows, all rows, and reports mixed in between", () => {
    const onSelectedChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        rowLabel={(j) => j.name}
        selectable
        isRowDisabled={(j) => j.paused === true}
        onSelectedChange={onSelectedChange}
      />,
    );
    const all = screen.getByRole("checkbox", { name: "Select all rows" });
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Atlas migration" }),
    );
    expect(onSelectedChange).toHaveBeenLastCalledWith(["b"]);
    expect(all.getAttribute("aria-checked")).toBe("mixed");
    expect(screen.getAllByRole("row")[2]?.getAttribute("aria-selected")).toBe(
      "true",
    );

    fireEvent.click(all);
    expect(onSelectedChange).toHaveBeenLastCalledWith(["b", "a", "c"]);
    expect(all.getAttribute("aria-checked")).toBe("true");
    expect(
      screen
        .getByRole("checkbox", { name: "Select Weekly digest" })
        .getAttribute("aria-checked"),
    ).toBe("false");

    fireEvent.click(all);
    expect(onSelectedChange).toHaveBeenLastCalledWith([]);
  });

  it("selects a range with Shift", () => {
    const onSelectedChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        rowLabel={(j) => j.name}
        selectable
        onSelectedChange={onSelectedChange}
      />,
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Search index" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select billing export" }),
      {
        shiftKey: true,
      },
    );
    expect(onSelectedChange).toHaveBeenLastCalledWith(["a", "b", "c"]);
  });

  it("shows skeleton rows while loading with no rows, and marks itself busy", () => {
    const { container } = render(
      <DataTable
        columns={columns}
        rows={[]}
        getRowId={(j: Job) => j.id}
        loading
        loadingRows={3}
      />,
    );
    expect(screen.getByRole("table").getAttribute("aria-busy")).toBe("true");
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(container.querySelectorAll('td [aria-hidden="true"]')).toHaveLength(
      6,
    );
  });

  it("shows the empty message across every column", () => {
    render(
      <DataTable
        columns={columns}
        rows={[]}
        getRowId={(j: Job) => j.id}
        selectable
        empty="No jobs match."
      />,
    );
    expect(
      screen
        .getByRole("cell", { name: "No jobs match." })
        .getAttribute("colspan"),
    ).toBe("3");
  });

  it("adds a footer row when a column has a footer", () => {
    render(
      <DataTable
        columns={[
          columns[0] as Column<Job>,
          { ...(columns[1] as Column<Job>), footer: "19,683" },
        ]}
        rows={jobs}
        getRowId={(j) => j.id}
      />,
    );
    expect(screen.getByText("19,683").closest("tfoot")).not.toBeNull();
  });

  it("draws cells with a custom renderer", () => {
    render(
      <DataTable
        columns={[
          {
            key: "name",
            header: "Job",
            cell: (j: Job) => <strong>{j.name}</strong>,
          },
        ]}
        rows={jobs.slice(0, 1)}
        getRowId={(j) => j.id}
      />,
    );
    expect(screen.getByText("Search index").tagName).toBe("STRONG");
  });
});
