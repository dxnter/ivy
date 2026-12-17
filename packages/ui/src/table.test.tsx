import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import { DataTable } from "./data-table.tsx";
import type { Column } from "./data-table.tsx";
import { FilterBar, useFilterState } from "./filter-bar.tsx";
import {
  filtersFromSearchParams,
  filtersToSearchParams,
  matchesFilters,
} from "./filters.ts";
import type {
  DisplayOptions,
  DisplayState,
  FilterField,
  FilterState,
} from "./filters.ts";
import { LinkProvider } from "./link.tsx";
import { Pagination, pageRange } from "./pagination.tsx";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table.tsx";

afterEach(cleanup);

interface Job {
  id: string;
  name: string;
  runs: number;
  paused?: boolean;
}

const jobs: Array<Job> = [
  { id: "a", name: "Search index", runs: 18_330 },
  { id: "b", name: "Atlas migration", runs: 1204 },
  { id: "c", name: "billing export", runs: 97 },
  { id: "d", name: "Weekly digest", runs: 52, paused: true },
];

const columns: Array<Column<Job>> = [
  { key: "name", header: "Job", sortable: true },
  { key: "runs", header: "Runs", numeric: true, sortable: true },
];

const firstColumn = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelectorAll("td")[0]?.textContent);

/** Makes every element report itself as `scroll` wide inside `client`. */
function overflow(scroll: number, client: number) {
  const spies = [
    vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockReturnValue(scroll),
    vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(client),
  ];
  return () => {
    for (const spy of spies) {
      spy.mockRestore();
    }
  };
}

function Orders({
  label,
  action = false,
}: {
  label?: string;
  action?: boolean;
}) {
  return (
    <Table {...(label === undefined ? {} : { "aria-label": label })}>
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>
            {action ? <button type="button">#1042</button> : "#1042"}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

describe("Table", () => {
  it("is a region named by its label, out of the tab order while it fits", () => {
    const restore = overflow(400, 400);
    render(<Orders label="Orders" />);
    const region = screen.getByRole("region", { name: "Orders" });
    expect(region.hasAttribute("tabindex")).toBe(false);
    restore();
  });

  it("takes focus when it scrolls, named or not", async () => {
    const restore = overflow(900, 400);
    const { container } = render(<Orders />);
    expect(screen.queryByRole("region")).toBeNull();
    const box = container.firstElementChild;
    await waitFor(() => expect(box?.getAttribute("tabindex")).toBe("0"));
    restore();
  });

  it("leaves focus to what it holds when that can be focused", () => {
    const restore = overflow(900, 400);
    render(<Orders label="Orders" action />);
    const region = screen.getByRole("region", { name: "Orders" });
    expect(region.hasAttribute("tabindex")).toBe(false);
    restore();
  });
});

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

  it("opens a row's detail in a full-width row beneath it", () => {
    const onExpandedChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        rowLabel={(j) => j.name}
        detail={(j) => (j.paused ? null : `${j.runs} runs logged`)}
        onExpandedChange={onExpandedChange}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Details for Weekly digest" }),
    ).toBeNull();
    const toggle = screen.getByRole("button", {
      name: "Details for Atlas migration",
    });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.hasAttribute("aria-controls")).toBe(false);

    fireEvent.click(toggle);
    expect(onExpandedChange).toHaveBeenLastCalledWith(["b"]);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const cell = screen.getByRole("cell", { name: "1204 runs logged" });
    expect(toggle.getAttribute("aria-controls")).toBe(cell.id);
    expect(cell.getAttribute("colspan")).toBe("3");
    const rows = screen.getAllByRole("row");
    expect(rows.indexOf(cell.closest("tr") as HTMLElement)).toBe(
      rows.indexOf(toggle.closest("tr") as HTMLElement) + 1,
    );

    fireEvent.click(toggle);
    expect(onExpandedChange).toHaveBeenLastCalledWith([]);
    expect(screen.queryByText("1204 runs logged")).toBeNull();
  });

  it("expands and collapses every row from the header", () => {
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        detail={(j) => `Detail ${j.id}`}
        defaultExpanded={["a"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Expand all rows" }));
    expect(screen.getAllByText(/^Detail /)).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Collapse all rows" }));
    expect(screen.queryAllByText(/^Detail /)).toHaveLength(0);
  });

  it("keeps one row open in single mode, with no header control", () => {
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        detail={(j) => `Detail ${j.id}`}
        expandMode="single"
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Expand all rows" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Details for a" }));
    fireEvent.click(screen.getByRole("button", { name: "Details for c" }));
    expect(screen.queryByText("Detail a")).toBeNull();
    expect(screen.getByText("Detail c")).toBeTruthy();
  });

  it("follows the controlled open rows", () => {
    const onExpandedChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        detail={(j) => `Detail ${j.id}`}
        expanded={["b"]}
        onExpandedChange={onExpandedChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Details for a" }));
    expect(onExpandedChange).toHaveBeenLastCalledWith(["b", "a"]);
    expect(screen.queryByText("Detail a")).toBeNull();
    expect(screen.getByText("Detail b")).toBeTruthy();
  });

  it("keeps a detail beneath its row through a sort, beside selection", () => {
    render(
      <DataTable
        columns={columns}
        rows={jobs}
        getRowId={(j) => j.id}
        rowLabel={(j) => j.name}
        selectable
        detail={(j) => `Detail ${j.id}`}
        defaultExpanded={["c"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Runs" }));
    const rows = screen.getAllByRole("row");
    const owner = screen
      .getByRole("checkbox", { name: "Select billing export" })
      .closest("tr") as HTMLElement;
    expect(rows[rows.indexOf(owner) + 1]?.textContent).toBe("Detail c");
    expect(
      screen.getByRole("cell", { name: "Detail c" }).getAttribute("colspan"),
    ).toBe("3");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select billing export" }),
    );
    expect(owner.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Detail c")).toBeTruthy();
  });
});

describe("pageRange", () => {
  const row = (page: number, count = 10) =>
    pageRange(page, count)
      .map((item) => (item.type === "page" ? item.page : "…"))
      .join(" ");

  it("keeps the same number of slots wherever the page is", () => {
    expect(row(1)).toBe("1 2 3 4 5 … 10");
    expect(row(5)).toBe("1 … 4 5 6 … 10");
    expect(row(7)).toBe("1 … 6 7 8 9 10");
    expect(row(10)).toBe("1 … 6 7 8 9 10");
  });

  it("never hides a single page behind an ellipsis", () => {
    expect(row(4)).toBe("1 2 3 4 5 … 10");
    expect(row(3, 7)).toBe("1 2 3 4 5 6 7");
  });
});

describe("Pagination", () => {
  it("marks the current page and moves between pages", () => {
    const onPageChange = vi.fn();
    render(
      <Pagination count={200} pageSize={20} onPageChange={onPageChange} />,
    );
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Page 1" })
        .getAttribute("aria-current"),
    ).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    expect(
      screen
        .getByRole("button", { name: "Page 3" })
        .getAttribute("aria-current"),
    ).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenLastCalledWith(4);
  });

  it("keeps an arrow that runs out focusable but inert", () => {
    const onPageChange = vi.fn();
    render(<Pagination count={40} pageSize={20} onPageChange={onPageChange} />);
    const previous = screen.getByRole("button", { name: "Previous" });
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect((previous as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(previous);
    expect(onPageChange).not.toHaveBeenCalled();
  });

  it("shows the range it is on", () => {
    render(
      <Pagination
        count={312}
        pageSize={20}
        defaultPage={2}
        showSummary
        locale="en-US"
      />,
    );
    expect(screen.getByText("21–40 of 312")).toBeTruthy();
    expect(screen.getByText("Page 2 of 16")).toBeTruthy();
  });

  it("formats its numbers in a locale it is given later", () => {
    const view = (locale: string) => (
      <Pagination
        count={2400}
        pageSize={1000}
        defaultPage={2}
        showSummary
        locale={locale}
      />
    );
    const { rerender } = render(view("en-US"));
    expect(screen.getByText("1,001–2,000 of 2,400")).toBeTruthy();
    rerender(view("de-DE"));
    expect(screen.getByText("1.001–2.000 of 2.400")).toBeTruthy();
  });

  it("makes pages links through the router", () => {
    const navigate = vi.fn();
    render(
      <LinkProvider
        navigate={(href, event) => {
          event.preventDefault();
          navigate(href);
        }}
      >
        <Pagination
          count={100}
          pageSize={10}
          defaultPage={2}
          getPageHref={(p) => `?page=${p}`}
        />
      </LinkProvider>,
    );
    const next = screen.getByRole("link", { name: "Next" });
    expect(next.getAttribute("href")).toBe("?page=3");
    expect(next.getAttribute("rel")).toBe("next");
    fireEvent.click(screen.getByRole("link", { name: "Page 5" }));
    expect(navigate).toHaveBeenCalledWith("?page=5");
  });

  it("pages by cursor with only the arrows", () => {
    const onNext = vi.fn();
    render(<Pagination variant="cursor" hasNext onNext={onNext} />);
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onNext).toHaveBeenCalled();
    expect(
      screen
        .getByRole("button", { name: "Previous" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });
});

const filterFields: Array<FilterField> = [
  {
    id: "status",
    label: "Status",
    options: [
      { value: "ready", label: "Ready" },
      { value: "running", label: "Running" },
      { value: "failed", label: "Failed" },
    ],
  },
  { id: "owner", label: "Owner", type: "text" },
];

interface Task {
  name: string;
  status: string;
  owner: string;
}

const tasks: Array<Task> = [
  { name: "Resize thumbnails", status: "ready", owner: "Mara Quill" },
  { name: "Rebuild search index", status: "running", owner: "Theo Brandt" },
  { name: "Send weekly digest", status: "failed", owner: "Mara Quill" },
];

const readers = {
  status: (task: Task) => task.status,
  owner: (task: Task) => task.owner,
  search: (task: Task) => task.name,
};

const names = (state: FilterState) =>
  tasks.flatMap((task) =>
    matchesFilters(task, state, readers) ? [task.name] : [],
  );

describe("matchesFilters", () => {
  it("keeps records matching any chosen value", () => {
    expect(
      names({
        query: "",
        filters: [
          {
            id: "1",
            field: "status",
            operator: "is",
            value: ["ready", "failed"],
          },
        ],
      }),
    ).toEqual(["Resize thumbnails", "Send weekly digest"]);
  });

  it("drops records matching a negative operator", () => {
    expect(
      names({
        query: "",
        filters: [
          { id: "1", field: "owner", operator: "not-contains", value: "mara" },
        ],
      }),
    ).toEqual(["Rebuild search index"]);
  });

  it("applies the search and every filter together, ignoring empty ones", () => {
    expect(
      names({
        query: "index",
        filters: [
          { id: "1", field: "status", operator: "is-not", value: ["failed"] },
          { id: "2", field: "owner", operator: "contains", value: "" },
        ],
      }),
    ).toEqual(["Rebuild search index"]);
  });
});

describe("filter URLs", () => {
  const state: FilterState = {
    query: "digest",
    filters: [
      {
        id: "1",
        field: "status",
        operator: "is-not",
        value: ["ready", "failed"],
      },
      { id: "2", field: "owner", operator: "contains", value: "Quill, M" },
    ],
    sort: { field: "name", direction: "desc" },
  };

  it("round-trips through search parameters, keeping others", () => {
    const params = filtersToSearchParams(state, "view=board&q=old");
    expect(params.get("view")).toBe("board");
    expect(params.getAll("f")).toEqual([
      "status.is-not:ready,failed",
      "owner.contains:~Quill, M",
    ]);
    const back = filtersFromSearchParams(params, filterFields, [
      { value: "name" },
    ]);
    expect(back.query).toBe("digest");
    expect(back.sort).toEqual(state.sort);
    expect(back.filters.map(({ id: _, ...rest }) => rest)).toEqual(
      state.filters.map(({ id: _, ...rest }) => rest),
    );
  });

  it("drops fields, operators and values that no longer exist", () => {
    const back = filtersFromSearchParams(
      "f=gone.is:x&f=status.near:ready,lost",
      filterFields,
    );
    expect(back.filters).toEqual([
      { id: "url-1", field: "status", operator: "is", value: ["ready"] },
    ]);
  });
});

describe("FilterBar", () => {
  const twoStatuses: FilterState = {
    query: "",
    filters: [
      { id: "s", field: "status", operator: "is", value: ["ready", "failed"] },
    ],
  };

  it("shows each filter as a group of its field, operator, values and remove", () => {
    render(<FilterBar fields={filterFields} defaultValue={twoStatuses} />);
    const token = screen.getByRole("group", { name: "Status filter" });
    expect(
      within(token).getByRole("button", { name: "Status is any of, change" }),
    ).toBeTruthy();
    expect(
      within(token).getByRole("combobox", { name: "Status values" }),
    ).toBeTruthy();
    expect(
      within(token).getByRole("button", { name: "Remove Status filter" }),
    ).toBeTruthy();
  });

  it("removes a filter and clears them all", () => {
    const onValueChange = vi.fn();
    render(
      <FilterBar
        fields={filterFields}
        defaultValue={{ ...twoStatuses, query: "index" }}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Status filter" }),
    );
    expect(screen.queryByRole("group", { name: "Status filter" })).toBeNull();
    expect(onValueChange).toHaveBeenLastCalledWith({
      query: "index",
      filters: [],
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onValueChange).toHaveBeenLastCalledWith({ query: "", filters: [] });
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("edits the inclusion without changing an exclusion on the same field", async () => {
    const exclude = {
      id: "skip",
      field: "status",
      operator: "is-not",
      value: ["ready"],
    };
    const change = vi.fn();
    render(
      <FilterBar
        fields={filterFields}
        defaultValue={{
          query: "",
          filters: [
            exclude,
            { id: "only", field: "status", operator: "is", value: ["failed"] },
          ],
        }}
        onValueChange={change}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Status" }));
    expect(
      (
        await screen.findByRole("menuitemcheckbox", { name: "Ready" })
      ).getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Running" }));
    expect(change).toHaveBeenCalledWith({
      query: "",
      filters: [
        exclude,
        {
          id: "only",
          field: "status",
          operator: "is",
          value: ["failed", "running"],
        },
      ],
    });
  });

  it("adds a filter from the Filter menu", async () => {
    render(<FilterBar fields={filterFields} />);
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Status" }));
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "Running" }),
    );
    const token = await screen.findByRole("group", { name: "Status filter" });
    expect(
      within(token).getByRole("button", { name: "Status is, change" }),
    ).toBeTruthy();
  });

  it("adds a text filter with its field focused", async () => {
    render(<FilterBar fields={filterFields} />);
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Owner" }));
    const input = await screen.findByRole("textbox", { name: "Owner text" });
    await waitFor(() => expect(document.activeElement).toBe(input));
  });

  it("says how many records are left, and describes the search with it", () => {
    render(
      <FilterBar fields={filterFields} resultCount={12} totalCount={48} />,
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("12 of 48 results");
    expect(
      screen
        .getByRole("searchbox", { name: "Search" })
        .getAttribute("aria-describedby"),
    ).toBe(status.id);
  });

  const displayOptions: DisplayOptions = {
    grouping: [
      { value: "status", label: "Status" },
      { value: "none", label: "No grouping" },
    ],
    ordering: [
      { value: "updated", label: "Updated" },
      { value: "name", label: "Name" },
    ],
    properties: [
      { value: "owner", label: "Owner" },
      { value: "due", label: "Due date" },
      { value: "size", label: "Size" },
    ],
    initial: {
      grouping: "status",
      ordering: { field: "updated", direction: "desc" },
      properties: ["owner", "due"],
    },
  };

  function Displayed({
    onDisplayChange,
  }: {
    onDisplayChange: (display: DisplayState) => void;
  }) {
    const [display, setDisplay] = useState(displayOptions.initial);
    return (
      <FilterBar
        fields={filterFields}
        displayOptions={displayOptions}
        display={display}
        onDisplayChange={(next) => {
          setDisplay(next);
          onDisplayChange(next);
        }}
      />
    );
  }

  it("changes properties and order from Display, apart from the filters", async () => {
    const onDisplayChange = vi.fn();
    const onValueChange = vi.fn();
    render(
      <>
        <Displayed onDisplayChange={onDisplayChange} />
        <FilterBar fields={filterFields} onValueChange={onValueChange} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Display" }));
    const dialog = await screen.findByRole("dialog", { name: "Display" });
    expect(
      within(dialog).getByRole("combobox", { name: "Grouping" }).textContent,
    ).toContain("Status");
    const size = within(dialog).getByRole("button", { name: "Size" });
    expect(size.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(size);
    expect(onDisplayChange).toHaveBeenLastCalledWith({
      ...displayOptions.initial,
      properties: ["owner", "due", "size"],
    });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Ascending" }));
    expect(onDisplayChange).toHaveBeenLastCalledWith({
      grouping: "status",
      ordering: { field: "updated", direction: "asc" },
      properties: ["owner", "due", "size"],
    });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("marks Display while it differs from the initial display, until Reset", async () => {
    const onDisplayChange = vi.fn();
    render(<Displayed onDisplayChange={onDisplayChange} />);
    expect(screen.getByRole("button", { name: "Display" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Display" }));
    const dialog = await screen.findByRole("dialog", { name: "Display" });
    const reset = within(dialog).getByRole("button", { name: "Reset" });
    expect(reset.hasAttribute("disabled")).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Owner" }));
    expect(
      screen.getByRole("button", { name: "Display (changed)" }),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Reset" }));
    expect(onDisplayChange).toHaveBeenLastCalledWith(displayOptions.initial);
    expect(screen.getByRole("button", { name: "Display" })).toBeTruthy();
  });

  it("has no Display button without display options", () => {
    render(<FilterBar fields={filterFields} />);
    expect(screen.queryByRole("button", { name: /Display/ })).toBeNull();
  });

  // A server cannot know the screen's width, so it draws the phone's Filters
  // button and the wide bar's Filter menu and tokens, and CSS shows one.
  // Once hydrated, the bar keeps only the layout for the screen.
  it("draws both layouts on a server, then keeps the one for the screen", async () => {
    const node = (
      <FilterBar
        fields={filterFields}
        defaultValue={twoStatuses}
        resultCount={2}
      />
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(node);
    document.body.append(container);
    const page = within(container);
    expect(page.getByRole("button", { name: "Filters (1)" })).toBeTruthy();
    expect(page.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(page.getByRole("group", { name: "Status filter" })).toBeTruthy();
    const errors: Array<unknown> = [];
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation((...args: Array<unknown>) => {
        errors.push(args);
      });
    try {
      await act(async () => {
        const root = hydrateRoot(container, node, {
          onRecoverableError: (error) => errors.push(error),
        });
        onTestFinished(() => {
          act(() => root.unmount());
          container.remove();
        });
      });
    } finally {
      consoleError.mockRestore();
    }
    expect(errors).toEqual([]);
    expect(page.queryByRole("button", { name: "Filters (1)" })).toBeNull();
    expect(page.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(page.getByRole("group", { name: "Status filter" })).toBeTruthy();
  });
});

function FilterMoves({
  onValueChange,
}: {
  onValueChange: (state: FilterState) => void;
}) {
  const filters = useFilterState({ onValueChange });
  return (
    <button
      type="button"
      onClick={() => {
        const [status, owner] = filterFields as [FilterField, FilterField];
        filters.addFilter(status, ["ready"]);
        filters.addFilter(owner, "Theo");
        filters.setQuery("index");
      }}
    >
      Apply {filters.activeCount}
    </button>
  );
}

describe("useFilterState", () => {
  it("builds moves made in one event on each other", () => {
    let latest: FilterState | undefined;
    render(
      <FilterMoves
        onValueChange={(state) => {
          latest = state;
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(latest?.filters.map((f) => f.field)).toEqual(["status", "owner"]);
    expect(latest?.query).toBe("index");
    expect(screen.getByRole("button").textContent).toBe("Apply 2");
  });
});

it("extends selection from the same record across a sort", () => {
  const changed = vi.fn();
  render(
    <DataTable
      rows={jobs}
      columns={columns}
      getRowId={(j) => j.id}
      selectable
      onSelectedChange={changed}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Select a" }));
  fireEvent.click(screen.getByRole("button", { name: "Runs" }));
  fireEvent.click(screen.getByRole("button", { name: "Runs" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select b" }), {
    shiftKey: true,
  });
  expect(changed).toHaveBeenLastCalledWith(["a", "b"]);
});
it("places missing numbers last in either order", () => {
  render(
    <DataTable
      rows={jobs}
      columns={[
        { key: "name", header: "Job" },
        {
          key: "runs",
          header: "Runs",
          sortable: true,
          numeric: true,
          value: (row: Job) => (row.id === "a" ? null : row.runs),
        },
      ]}
      getRowId={(j) => j.id}
    />,
  );
  const sort = screen.getByRole("button", { name: "Runs" });
  fireEvent.click(sort);
  expect(firstColumn().at(-1)).toBe("Search index");
  fireEvent.click(sort);
  expect(firstColumn().at(-1)).toBe("Search index");
});
it("preserves literal option markers and rejects malformed sorts", () => {
  const fields = [{ id: "tag", label: "Tag" }];
  const value = ["~ready", "a%2Cb", "a,b", "a%252C"];
  const params = filtersToSearchParams({
    filters: [{ id: "a", field: "tag", operator: "is", value }],
    query: "",
  });
  expect(
    filtersFromSearchParams(params.toString(), fields).filters[0]?.value,
  ).toEqual(value);
  expect(filtersFromSearchParams("sort=foo", fields).sort).toBeUndefined();
  expect(
    filtersFromSearchParams("sort=unknown.asc", fields).sort,
  ).toBeUndefined();
  expect(
    filtersFromSearchParams("f=status.is:~ea", filterFields).filters,
  ).toEqual([]);
});

it("identifies selectable records with row headings", () => {
  render(
    <DataTable
      columns={[{ key: "name", header: "Job", rowHeader: true }]}
      rows={jobs}
      getRowId={(j) => j.id}
      selectable
      stickyFirstColumn
    />,
  );
  expect(
    screen
      .getByRole("rowheader", { name: "Search index" })
      .getAttribute("scope"),
  ).toBe("row");
});
