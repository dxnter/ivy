import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Autocomplete } from "./autocomplete.tsx";
import { Combobox } from "./combobox.tsx";
import { Field } from "./field.tsx";
import { Select } from "./select.tsx";

afterEach(cleanup);

const people = [
  { value: "mara", label: "Mara Quill", keywords: ["Design"] },
  { value: "theo", label: "Theo Brandt", keywords: ["Platform"] },
  { value: "kofi", label: "Kofi Asante", keywords: ["Platform"] },
  { value: "ruth", label: "Ruth Calloway", disabled: true },
];

const type = async (input: HTMLElement, text: string) => {
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.change(input, { target: { value: text } });
  await screen.findByRole("listbox");
};
const optionNames = () =>
  screen.queryAllByRole("option").map((o) => o.textContent);

// Tries every way a person opens a list, then lets Base UI settle.
const tryToOpen = async (element: HTMLElement) => {
  fireEvent.focus(element);
  fireEvent.click(element);
  fireEvent.keyDown(element, { key: "ArrowDown" });
  fireEvent.keyDown(element, { key: "Enter" });
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  });
};

describe("Combobox", () => {
  it("is named by its field and shows a default value's label", () => {
    render(
      <Field label="Owner">
        <Combobox items={people} defaultValue="theo" />
      </Field>,
    );
    const input = screen.getByRole("combobox", { name: "Owner" });
    expect((input as HTMLInputElement).value).toBe("Theo Brandt");
  });

  it("names its open button for what it does, not by the field", () => {
    render(
      <Field label="Owner">
        <Combobox items={people} />
      </Field>,
    );
    expect(screen.getByRole("button", { name: "Show options" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Owner" })).toBeNull();
  });

  it("distinguishes a typed query from a reset after dismissal", async () => {
    const change = vi.fn();
    render(
      <Combobox
        items={people}
        aria-label="Owner"
        onInputValueChange={change}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Owner" });
    await type(input, "platform");
    expect(change).toHaveBeenCalledWith("platform", "input-change");
    fireEvent.keyDown(input, { key: "Escape" });
    await waitFor(() => expect(change).toHaveBeenCalledWith("", "input-clear"));
  });

  it("filters by label and by keyword", async () => {
    render(<Combobox items={people} aria-label="Owner" />);
    const input = screen.getByRole("combobox", { name: "Owner" });
    await type(input, "platform");
    expect(optionNames()).toEqual(["Theo Brandt", "Kofi Asante"]);
    await type(input, "quill");
    expect(optionNames()).toEqual(["Mara Quill"]);
  });

  it("picks the first match with Enter", async () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        items={people}
        aria-label="Owner"
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Owner" });
    await type(input, "kofi");
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith("kofi"));
  });

  it("says so when nothing matches", async () => {
    render(
      <Combobox items={people} aria-label="Owner" emptyMessage="Nobody." />,
    );
    await type(screen.getByRole("combobox", { name: "Owner" }), "zzz");
    expect(await screen.findByText("Nobody.")).toBeTruthy();
  });

  it("shows several values as chips that can be removed", async () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        multiple
        items={people}
        defaultValue={["mara", "kofi"]}
        aria-label="Reviewers"
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove Mara Quill" }));
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith(["kofi"]));
  });

  it("offers to add what was typed and selects what onCreate returns", async () => {
    const onValueChange = vi.fn();
    const onCreate = vi.fn((label: string) => ({ value: "perf", label }));
    render(
      <Combobox
        multiple
        items={people}
        aria-label="Labels"
        onCreate={onCreate}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Labels" });
    await type(input, "Perf");
    const add = screen.getByRole("option", { name: "Create “Perf”" });
    fireEvent.click(add);
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith(["perf"]));
    expect(onCreate).toHaveBeenCalledWith("Perf");
    expect(screen.getByRole("button", { name: "Remove Perf" })).toBeTruthy();
  });

  it("does not offer to add a label that already exists", async () => {
    render(
      <Combobox items={people} aria-label="Owner" onCreate={() => undefined} />,
    );
    await type(
      screen.getByRole("combobox", { name: "Owner" }),
      "  theo brandt ",
    );
    expect(optionNames()).toEqual(["Theo Brandt"]);
  });

  it("creates from the keyboard, busy while pending, then selects and closes", async () => {
    let finish: () => void = () => {};
    const onValueChange = vi.fn();
    render(
      <Combobox
        items={people}
        aria-label="Owner"
        onValueChange={onValueChange}
        onCreate={(label) =>
          new Promise((resolve) => {
            finish = () => resolve({ value: "iris", label });
          })
        }
      />,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Owner",
    });
    await type(input, "Iris Vale");
    expect(optionNames()).toEqual(["Create “Iris Vale”"]);
    fireEvent.keyDown(input, { key: "Enter" });
    const row = await screen.findByRole("option", {
      name: "Create “Iris Vale”",
    });
    await waitFor(() => expect(row.getAttribute("aria-busy")).toBe("true"));
    // The field keeps the typed text and stays usable while it waits.
    expect(input.value).toBe("Iris Vale");
    expect(input.disabled).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    await act(async () => {
      finish();
    });
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith("iris"));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe("Iris Vale");
  });

  it("shows why creating failed above the list, and keeps what was typed", async () => {
    const onValueChange = vi.fn();
    render(
      <Combobox
        multiple
        items={people}
        aria-label="Reviewers"
        onValueChange={onValueChange}
        onCreate={() =>
          Promise.reject(new Error("Names are 20 characters at most."))
        }
      />,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Reviewers",
    });
    await type(input, "Iris Vale");
    fireEvent.click(screen.getByRole("option", { name: "Create “Iris Vale”" }));
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("status")
          .some((el) => el.textContent === "Names are 20 characters at most."),
      ).toBe(true),
    );
    expect(input.value).toBe("Iris Vale");
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "Iris" } });
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("status")
          .some((el) => el.textContent?.includes("20 characters")),
      ).toBe(false),
    );
  });

  it("creates in multiple mode when onCreate returns nothing", async () => {
    const onCreate = vi.fn(async () => {});
    const onValueChange = vi.fn();
    render(
      <Combobox
        multiple
        items={people}
        aria-label="Reviewers"
        onCreate={onCreate}
        onValueChange={onValueChange}
      />,
    );
    await type(screen.getByRole("combobox", { name: "Reviewers" }), " Iris ");
    fireEvent.click(screen.getByRole("option", { name: "Create “Iris”" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith("Iris"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("shows every option as given when filter is null", async () => {
    render(<Combobox items={people} aria-label="Owner" filter={null} />);
    await type(screen.getByRole("combobox", { name: "Owner" }), "zzz");
    expect(optionNames()).toHaveLength(4);
  });

  it("shows its value but does not open when read-only", async () => {
    render(
      <Combobox
        items={people}
        defaultValue="theo"
        aria-label="Owner"
        readOnly
      />,
    );
    const input = screen.getByRole("combobox", { name: "Owner" });
    expect((input as HTMLInputElement).value).toBe("Theo Brandt");
    await tryToOpen(input);
    await tryToOpen(screen.getByRole("button", { name: "Show options" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input.getAttribute("aria-expanded")).not.toBe("true");
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("offers no clear button when disabled", () => {
    render(
      <Combobox
        items={people}
        defaultValue="theo"
        aria-label="Owner"
        disabled
      />,
    );
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("does not open its popup when read-only with the search inside", async () => {
    render(
      <Field label="Owner">
        <Combobox items={people} defaultValue="theo" searchInPopup readOnly />
      </Field>,
    );
    const trigger = screen.getByRole("combobox", { name: "Owner" });
    expect(trigger.textContent).toContain("Theo Brandt");
    await tryToOpen(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps its chips, without remove buttons, when read-only", () => {
    render(
      <Combobox
        multiple
        items={people}
        defaultValue={["mara", "kofi"]}
        aria-label="Reviewers"
        readOnly
      />,
    );
    expect(screen.getByText("Mara Quill")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Remove Mara Quill" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  });

  it("announces loading", async () => {
    render(<Combobox items={[]} aria-label="Owner" loading filter={null} />);
    await type(screen.getByRole("combobox", { name: "Owner" }), "a");
    const statuses = screen.getAllByRole("status").map((el) => el.textContent);
    expect(statuses.some((t) => t?.includes("Searching"))).toBe(true);
    expect(statuses.some((t) => t?.includes("No matches"))).toBe(false);
  });
});

describe("Autocomplete", () => {
  it("suggests matching strings and keeps free text", async () => {
    const onValueChange = vi.fn();
    render(
      <Autocomplete
        items={["Designer", "Engineer", "Analyst"]}
        aria-label="Job title"
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Job title" });
    await type(input, "eer");
    expect(optionNames()).toEqual(["Engineer"]);
    expect(onValueChange).toHaveBeenLastCalledWith("eer");
  });

  it("shows its text but does not open when read-only", async () => {
    render(
      <Field label="Job title">
        <Autocomplete
          items={["Designer", "Engineer", "Analyst"]}
          defaultValue="Engineer"
          openOnInputClick
          readOnly
        />
      </Field>,
    );
    const input = screen.getByRole("combobox", { name: "Job title" });
    expect((input as HTMLInputElement).value).toBe("Engineer");
    await tryToOpen(input);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input.getAttribute("aria-expanded")).not.toBe("true");
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });

  it("reports the option picked", async () => {
    const onSelect = vi.fn();
    render(
      <Autocomplete items={people} aria-label="Person" onSelect={onSelect} />,
    );
    await type(screen.getByRole("combobox", { name: "Person" }), "mara");
    fireEvent.click(screen.getByRole("option", { name: "Mara Quill" }));
    await waitFor(() =>
      expect(onSelect).toHaveBeenCalledWith(
        expect.objectContaining({ value: "mara" }),
      ),
    );
  });
});

describe("Autocomplete, disabled", () => {
  it("offers no clear button", () => {
    render(
      <Autocomplete
        items={["Designer", "Engineer"]}
        defaultValue="Engineer"
        aria-label="Job title"
        disabled
      />,
    );
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
});

describe("Autocomplete names", () => {
  it("names its clear button and suggestion list for what they hold", async () => {
    render(
      <Autocomplete
        items={["Designer", "Engineer"]}
        aria-label="Search"
        clearLabel="Clear search"
        listLabel="Suggestions"
      />,
    );
    await type(screen.getByRole("combobox", { name: "Search" }), "e");
    expect(screen.getByRole("listbox", { name: "Suggestions" })).toBeTruthy();
    // The open list hides the rest from assistive technology.
    expect(
      screen.getByRole("button", { name: "Clear search", hidden: true }),
    ).toBeTruthy();
  });

  it("keeps the plain clear name by default", async () => {
    render(<Autocomplete items={["Designer"]} aria-label="Job" />);
    await type(screen.getByRole("combobox", { name: "Job" }), "d");
    expect(
      screen.getByRole("button", { name: "Clear", hidden: true }),
    ).toBeTruthy();
  });
});

describe("Autocomplete fixes", () => {
  it("gives inputRef the text input, not the hidden form input", () => {
    const ref = createRef<HTMLInputElement>();
    render(
      <Autocomplete items={["Designer"]} aria-label="Job" inputRef={ref} />,
    );
    expect(ref.current).toBe(screen.getByRole("combobox", { name: "Job" }));
  });

  it("shows a row of its own after the groups", async () => {
    render(
      <Autocomplete
        aria-label="Search"
        filter={null}
        items={[
          { label: "People", items: people.slice(0, 2) },
          { value: "search", label: "Search for everything" },
        ]}
      />,
    );
    await type(screen.getByRole("combobox"), "a");
    expect(optionNames()).toEqual([
      "Mara Quill",
      "Theo Brandt",
      "Search for everything",
    ]);
    expect(screen.getByRole("group", { name: "People" })).toBeTruthy();
    expect(
      within(screen.getByRole("listbox")).getAllByRole("group"),
    ).toHaveLength(2);
  });

  it("shows a row of its own before the groups", async () => {
    render(
      <Autocomplete
        aria-label="Search"
        filter={null}
        items={[
          { value: "recent", label: "Recent" },
          { label: "People", items: people.slice(0, 1) },
        ]}
      />,
    );
    await type(screen.getByRole("combobox"), "a");
    expect(optionNames()).toEqual(["Recent", "Mara Quill"]);
  });

  it("tells rows apart by value when labels repeat", async () => {
    const onSelect = vi.fn();
    render(
      <Autocomplete
        aria-label="Place"
        filter={null}
        onSelect={onSelect}
        items={[
          { value: "springfield-or", label: "Springfield" },
          { value: "springfield-il", label: "Springfield" },
        ]}
      />,
    );
    await type(screen.getByRole("combobox"), "spring");
    fireEvent.click(screen.getAllByRole("option")[1] as HTMLElement);
    await waitFor(() =>
      expect(onSelect).toHaveBeenCalledWith(
        expect.objectContaining({ value: "springfield-il" }),
      ),
    );
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it("picks the highlighted row by value with Enter", async () => {
    const onSelect = vi.fn();
    render(
      <Autocomplete
        aria-label="Person"
        items={people}
        autoHighlight
        onSelect={onSelect}
      />,
    );
    const input = screen.getByRole("combobox");
    await type(input, "theo");
    await waitFor(() =>
      expect(input.getAttribute("aria-activedescendant")).toBeTruthy(),
    );
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ value: "theo" }),
    );
  });

  it("keeps the typed text when fillOnSelect is off", async () => {
    const onValueChange = vi.fn();
    const onSelect = vi.fn();
    render(
      <Autocomplete
        aria-label="Person"
        items={people}
        fillOnSelect={false}
        onValueChange={onValueChange}
        onSelect={onSelect}
      />,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await type(input, "mara");
    fireEvent.click(screen.getByRole("option", { name: "Mara Quill" }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledOnce());
    expect(input.value).toBe("mara");
    expect(onValueChange).not.toHaveBeenCalledWith("Mara Quill");
  });

  it("still fills the field by default", async () => {
    render(<Autocomplete aria-label="Person" items={people} />);
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await type(input, "mara");
    fireEvent.click(screen.getByRole("option", { name: "Mara Quill" }));
    await waitFor(() => expect(input.value).toBe("Mara Quill"));
  });

  it("submits its form on Enter with no row highlighted", async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <Autocomplete aria-label="Search" items={["Designer", "Engineer"]} />
      </form>,
    );
    const input = screen.getByRole("combobox");
    await type(input, "e");
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("leaves Enter on a highlighted row to the row", async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    const onSelect = vi.fn();
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <Autocomplete
          aria-label="Search"
          items={["Designer", "Engineer"]}
          onSelect={onSelect}
        />
      </form>,
    );
    const input = screen.getByRole("combobox");
    await type(input, "e");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await waitFor(() =>
      expect(input.getAttribute("aria-activedescendant")).toBeTruthy(),
    );
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("takes autoFocus, type search and a keyboard hint", () => {
    render(
      <Autocomplete
        aria-label="Search"
        items={["Designer"]}
        autoFocus
        type="search"
        enterKeyHint="search"
      />,
    );
    const input = screen.getByRole("combobox");
    expect(input.getAttribute("type")).toBe("search");
    expect(input.getAttribute("enterkeyhint")).toBe("search");
    expect(document.activeElement).toBe(input);
  });

  it("passes input attributes through to the text input", () => {
    const onKeyDown = vi.fn();
    render(
      <>
        <p id="hint">Try a role</p>
        <Autocomplete
          aria-label="Job"
          aria-describedby="hint"
          items={[]}
          name="job"
          autoCorrect="off"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          inputMode="search"
          onKeyDown={onKeyDown}
        />
      </>,
    );
    const input = screen.getByRole("combobox", { name: "Job" });
    expect(input.getAttribute("autocorrect")).toBe("off");
    expect(input.getAttribute("autocapitalize")).toBe("none");
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("inputmode")).toBe("search");
    expect(input.getAttribute("aria-describedby")).toContain("hint");
    fireEvent.keyDown(input, { key: "a" });
    expect(onKeyDown).toHaveBeenCalledOnce();
  });
});

describe("Autocomplete, type search on a touch screen", () => {
  const touch = () =>
    vi
      .spyOn(window, "matchMedia")
      .mockImplementation(
        (query: string) =>
          ({ matches: query === "(pointer: coarse)" }) as MediaQueryList,
      );

  afterEach(() => vi.restoreAllMocks());

  it("puts the keyboard away when the suggestions are dragged", async () => {
    render(
      <Autocomplete
        aria-label="Search"
        type="search"
        items={["Designer", "Engineer"]}
      />,
    );
    const input = screen.getByRole("combobox");
    act(() => input.focus());
    await type(input, "e");
    const list = screen.getByRole("listbox");
    fireEvent.touchMove(within(list).getAllByRole("option")[1] as HTMLElement);
    expect(document.activeElement).not.toBe(input);
    // The suggestions stay open to be read.
    expect(screen.getByRole("listbox")).toBe(list);
  });

  it("keeps the keyboard up for a text field, or when asked to", () => {
    const { rerender } = render(
      <>
        <Autocomplete aria-label="Search" items={["Designer"]} />
        <p>Results</p>
      </>,
    );
    const input = screen.getByRole("combobox");
    act(() => input.focus());
    fireEvent.touchMove(screen.getByText("Results"));
    expect(document.activeElement).toBe(input);
    rerender(
      <>
        <Autocomplete
          aria-label="Search"
          type="search"
          dismissKeyboard={false}
          items={["Designer"]}
        />
        <p>Results</p>
      </>,
    );
    fireEvent.touchMove(screen.getByText("Results"));
    expect(document.activeElement).toBe(input);
  });

  it("puts the keyboard away after the Search key submits", async () => {
    vi.useFakeTimers();
    try {
      touch();
      const onSubmit = vi.fn((event: Event) => event.preventDefault());
      render(
        <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
          <Autocomplete
            aria-label="Search"
            type="search"
            items={["Designer", "Engineer"]}
          />
        </form>,
      );
      const input = screen.getByRole("combobox");
      act(() => input.focus());
      fireEvent.keyDown(input, { key: "Enter" });
      expect(onSubmit).toHaveBeenCalledOnce();
      act(() => {
        vi.runAllTimers();
      });
      expect(document.activeElement).not.toBe(input);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the keyboard up when the Search key picks a suggestion", async () => {
    touch();
    const onSelect = vi.fn();
    render(
      <Autocomplete
        aria-label="Search"
        type="search"
        items={["Designer", "Engineer"]}
        onSelect={onSelect}
      />,
    );
    const input = screen.getByRole("combobox");
    act(() => input.focus());
    await type(input, "e");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await waitFor(() =>
      expect(input.getAttribute("aria-activedescendant")).toBeTruthy(),
    );
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledOnce();
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(document.activeElement).toBe(input);
  });
});

describe("Select", () => {
  it("shows the first label and a count for several values", () => {
    render(
      <Select
        multiple
        items={people}
        defaultValue={["mara", "kofi"]}
        aria-label="People"
      />,
    );
    expect(screen.getByRole("combobox", { name: "People" }).textContent).toBe(
      "Mara Quill +1",
    );
  });

  it("labels groups", async () => {
    render(
      <Select
        items={[
          { label: "Design", items: people.slice(0, 1) },
          { label: "Platform", items: people.slice(1, 3) },
        ]}
        aria-label="Owner"
        defaultOpen
      />,
    );
    const list = await screen.findByRole("listbox");
    expect(within(list).getByText("Platform")).toBeTruthy();
    expect(within(list).getAllByRole("option")).toHaveLength(3);
  });
});
