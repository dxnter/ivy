import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useRef, useState } from "react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Checkbox } from "./checkbox.tsx";
import {
  Chip,
  ChipGroup,
  ChipList,
  LinkChip,
  MenuChip,
  RemovableChip,
} from "./chips.tsx";
import { control } from "./control.ts";
import { Field } from "./field.tsx";
import { Form } from "./form.tsx";
import {
  iconBold,
  iconItalic,
  iconLayoutGrid,
  iconList,
  iconTextAlignCenter,
  iconTextAlignStart,
  iconUnderline,
} from "./icon-set.ts";
import { Menu, MenuRadioGroup, MenuRadioItem } from "./menu.tsx";
import { Radio, RadioGroup } from "./radio.tsx";
import { Segment, SegmentedControl } from "./segmented-control.tsx";
import { SwatchPicker } from "./swatch-picker.tsx";
import { Switch } from "./switch.tsx";
import { Toggle, ToggleGroup } from "./toggle-group.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const describedBy = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .filter(Boolean);

// Whether an element wears the read-only look every other control has.
const looksReadOnly = (element: HTMLElement) => {
  const classes = stylex.props(control.readOnly).className?.split(" ") ?? [];
  return (
    classes.length > 0 &&
    classes.every((name) => element.classList.contains(name))
  );
};

describe("Checkbox", () => {
  it("is a checkbox named by its label that toggles from it", () => {
    const onCheckedChange = vi.fn();
    render(
      <Checkbox
        label="Send a weekly digest"
        onCheckedChange={onCheckedChange}
      />,
    );
    const box = screen.getByRole("checkbox", { name: "Send a weekly digest" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByText("Send a weekly digest"));
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
  });

  it("is described by its description", () => {
    render(
      <Checkbox label="Send a weekly digest" description="Mondays at 9." />,
    );
    expect(describedBy(screen.getByRole("checkbox"))).toContain(
      "Mondays at 9.",
    );
  });

  it("reports mixed when indeterminate", () => {
    render(<Checkbox label="Select all" indeterminate />);
    expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe(
      "mixed",
    );
  });

  it("does not toggle when disabled", () => {
    render(<Checkbox label="Send a weekly digest" disabled />);
    const box = screen.getByRole("checkbox");
    fireEvent.click(screen.getByText("Send a weekly digest"));
    expect(box.getAttribute("aria-checked")).toBe("false");
    expect(box.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows its error and is described by it", () => {
    render(
      <Checkbox
        label="I accept the terms"
        error="Accept the terms to continue."
      />,
    );
    const box = screen.getByRole("checkbox");
    expect(box.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Accept the terms to continue.")).toBeTruthy();
    expect(describedBy(box)).toContain("Accept the terms to continue.");
  });

  it("shows a message when a required box is left unchecked", async () => {
    render(
      <Form>
        <Checkbox label="I accept the terms" name="terms" required />
        <button type="submit">Submit</button>
      </Form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    const box = screen.getByRole("checkbox");
    await waitFor(() => expect(box.getAttribute("aria-invalid")).toBe("true"));
    expect(describedBy(box).length).toBeGreaterThan(0);
  });

  it("looks read-only, as the other controls do, and does not toggle", () => {
    render(
      <>
        <Checkbox label="Sync contacts" readOnly defaultChecked />
        <Checkbox label="Share usage" />
      </>,
    );
    const box = screen.getByRole("checkbox", { name: "Sync contacts" });
    expect(looksReadOnly(box)).toBe(true);
    expect(
      looksReadOnly(screen.getByRole("checkbox", { name: "Share usage" })),
    ).toBe(false);
    fireEvent.click(screen.getByText("Sync contacts"));
    expect(box.getAttribute("aria-checked")).toBe("true");
  });
});

describe("Switch", () => {
  it("is a switch named by its label that toggles from it", () => {
    render(<Switch label="Email alerts" />);
    const control = screen.getByRole("switch", { name: "Email alerts" });
    expect(control.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByText("Email alerts"));
    expect(control.getAttribute("aria-checked")).toBe("true");
  });

  it("looks read-only, as the other controls do, and does not toggle", () => {
    render(
      <>
        <Switch label="Auto-renew" readOnly defaultChecked />
        <Switch label="Email alerts" />
      </>,
    );
    const toggle = screen.getByRole("switch", { name: "Auto-renew" });
    expect(looksReadOnly(toggle)).toBe(true);
    expect(
      looksReadOnly(screen.getByRole("switch", { name: "Email alerts" })),
    ).toBe(false);
    fireEvent.click(screen.getByText("Auto-renew"));
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });
});

describe("RadioGroup", () => {
  const group = (props: { error?: string; disabled?: boolean } = {}) =>
    render(
      <RadioGroup label="Storage" defaultValue="ssd" {...props}>
        <Radio value="ssd" label="SSD" />
        <Radio value="hdd" label="HDD" />
      </RadioGroup>,
    );

  it("is a radio group named by its label", () => {
    group();
    expect(screen.getByRole("radiogroup", { name: "Storage" })).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "SSD" }).getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("selects the option clicked", () => {
    group();
    fireEvent.click(screen.getByRole("radio", { name: "HDD" }));
    expect(
      screen.getByRole("radio", { name: "HDD" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      screen.getByRole("radio", { name: "SSD" }).getAttribute("aria-checked"),
    ).toBe("false");
  });

  it("shows its error", () => {
    group({ error: "Choose where to store backups." });
    expect(screen.getByText("Choose where to store backups.")).toBeTruthy();
  });

  it("describes each option by its own description", () => {
    render(
      <RadioGroup label="Delivery" defaultValue="standard">
        <Radio
          value="standard"
          label="Standard"
          description="3 to 5 business days."
        />
        <Radio value="express" label="Express" description="Next day." />
      </RadioGroup>,
    );
    const standard = describedBy(
      screen.getByRole("radio", { name: "Standard" }),
    );
    expect(standard).toContain("3 to 5 business days.");
    expect(standard).not.toContain("Next day.");
    expect(
      describedBy(screen.getByRole("radio", { name: "Express" })),
    ).toContain("Next day.");
  });

  it("looks read-only, as the other controls do, and keeps its value", () => {
    render(
      <RadioGroup label="Storage" defaultValue="ssd" readOnly>
        <Radio value="ssd" label="SSD" />
        <Radio value="hdd" label="HDD" />
      </RadioGroup>,
    );
    const ssd = screen.getByRole("radio", { name: "SSD" });
    const hdd = screen.getByRole("radio", { name: "HDD" });
    expect(looksReadOnly(ssd)).toBe(true);
    expect(looksReadOnly(hdd)).toBe(true);
    fireEvent.click(hdd);
    expect(ssd.getAttribute("aria-checked")).toBe("true");
  });

  it("looks editable when not read-only", () => {
    group();
    expect(looksReadOnly(screen.getByRole("radio", { name: "SSD" }))).toBe(
      false,
    );
  });

  it("disables every option", () => {
    group({ disabled: true });
    fireEvent.click(screen.getByRole("radio", { name: "HDD" }));
    expect(
      screen.getByRole("radio", { name: "HDD" }).getAttribute("aria-checked"),
    ).toBe("false");
  });
});

describe("ChipGroup", () => {
  const genres = (
    <>
      <Chip value="drama">Drama</Chip>
      <Chip value="comedy">Comedy</Chip>
      <Chip value="horror">Horror</Chip>
    </>
  );
  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed");

  it("presses one chip at a time and lets it go again", () => {
    const onValueChange = vi.fn<(value: string | null) => void>();
    render(
      <ChipGroup label="Genre" onValueChange={onValueChange}>
        {genres}
      </ChipGroup>,
    );
    expect(screen.getByRole("group", { name: "Genre" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Drama" }));
    fireEvent.click(screen.getByRole("button", { name: "Comedy" }));
    expect(pressed("Drama")).toBe("false");
    expect(pressed("Comedy")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Comedy" }));
    expect(pressed("Comedy")).toBe("false");
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
      "drama",
      "comedy",
      null,
    ]);
  });

  it("keeps the last chip pressed when a choice is required", () => {
    render(
      <ChipGroup label="Genre" defaultValue="drama" required>
        {genres}
      </ChipGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Drama" }));
    expect(pressed("Drama")).toBe("true");
  });

  it("presses several chips in multiple mode", () => {
    const onValueChange = vi.fn<(value: Array<string>) => void>();
    render(
      <ChipGroup
        label="Genre"
        multiple
        defaultValue={["drama"]}
        onValueChange={onValueChange}
      >
        {genres}
      </ChipGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Horror" }));
    expect(pressed("Drama")).toBe("true");
    expect(pressed("Horror")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith(["drama", "horror"]);
  });
});

function Periods(props: {
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  return (
    <SegmentedControl label="Period" defaultValue="year" {...props}>
      <Segment value="year">This year</Segment>
      <Segment value="last">Last year</Segment>
      <Segment value="all" disabled>
        All time
      </Segment>
    </SegmentedControl>
  );
}

describe("SegmentedControl", () => {
  it("is a named radio group with the default option chosen", () => {
    render(<Periods />);
    expect(screen.getByRole("radiogroup", { name: "Period" })).toBeTruthy();
    const year = screen.getByRole("radio", { name: "This year" });
    expect(year.getAttribute("aria-checked")).toBe("true");
    expect(
      screen
        .getByRole("radio", { name: "Last year" })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });

  it("is one tab stop, on the chosen option", () => {
    render(<Periods />);
    expect(
      screen.getByRole("radio", { name: "This year" }).getAttribute("tabindex"),
    ).toBe("0");
    expect(
      screen.getByRole("radio", { name: "Last year" }).getAttribute("tabindex"),
    ).toBe("-1");
  });

  it("chooses on click and with the arrow keys", async () => {
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Periods onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Last year" }));
    expect(onValueChange).toHaveBeenLastCalledWith("last");
    const last = screen.getByRole("radio", { name: "Last year" });
    expect(last.getAttribute("aria-checked")).toBe("true");
    act(() => last.focus());
    fireEvent.keyDown(last, { key: "ArrowLeft" });
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith("year"));
    const year = screen.getByRole("radio", { name: "This year" });
    expect(document.activeElement).toBe(year);
    expect(year.getAttribute("aria-checked")).toBe("true");
  });

  it("skips and refuses a disabled option", () => {
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Periods onValueChange={onValueChange} />);
    const all = screen.getByRole("radio", { name: "All time" });
    expect(all.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(all);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("follows a controlled value", () => {
    const { rerender } = render(<Periods value="year" />);
    rerender(<Periods value="last" />);
    expect(
      screen
        .getByRole("radio", { name: "Last year" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("names options that show only an icon", () => {
    render(
      <SegmentedControl label="Layout" defaultValue="grid">
        <Segment value="grid" icon={iconLayoutGrid} aria-label="Grid" />
        <Segment value="list" icon={iconList} aria-label="List" />
      </SegmentedControl>,
    );
    expect(
      screen.getByRole("radio", { name: "Grid" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.getByRole("radio", { name: "List" })).toBeTruthy();
  });

  it("disables every option", () => {
    render(
      <SegmentedControl label="Period" disabled defaultValue="year">
        <Segment value="year">This year</Segment>
        <Segment value="last">Last year</Segment>
      </SegmentedControl>,
    );
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio.getAttribute("aria-disabled")).toBe("true");
    }
  });
});

describe("SwatchPicker", () => {
  it("is a named radio group of swatches named by their colors", () => {
    render(<SwatchPicker label="Label color" defaultValue="data3" />);
    const group = screen.getByRole("radiogroup", { name: "Label color" });
    expect(
      within(group)
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("aria-label")),
    ).toEqual(["Blue", "Green", "Purple", "Teal", "Gold", "Pink", "Gray"]);
    expect(
      screen
        .getByRole("radio", { name: "Purple" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("is one tab stop, on the chosen swatch", () => {
    render(<SwatchPicker label="Label color" defaultValue="data2" />);
    expect(
      screen.getByRole("radio", { name: "Green" }).getAttribute("tabindex"),
    ).toBe("0");
    expect(
      screen.getByRole("radio", { name: "Blue" }).getAttribute("tabindex"),
    ).toBe("-1");
  });

  it("chooses a slot on click and with the arrow keys", async () => {
    const onValueChange = vi.fn<(value: string) => void>();
    render(<SwatchPicker label="Label color" onValueChange={onValueChange} />);
    const teal = screen.getByRole("radio", { name: "Teal" });
    fireEvent.click(teal);
    expect(onValueChange).toHaveBeenLastCalledWith("data4");
    act(() => teal.focus());
    fireEvent.keyDown(teal, { key: "ArrowRight" });
    await waitFor(() =>
      expect(onValueChange).toHaveBeenLastCalledWith("data5"),
    );
    expect(document.activeElement).toBe(
      screen.getByRole("radio", { name: "Gold" }),
    );
  });

  it("offers only the slots given, in their order", () => {
    render(<SwatchPicker label="Tag color" slots={["data6", "data1"]} />);
    expect(
      screen
        .getAllByRole("radio")
        .map((radio) => radio.getAttribute("aria-label")),
    ).toEqual(["Pink", "Blue"]);
  });

  it("follows a controlled value", () => {
    const { rerender } = render(
      <SwatchPicker label="Label color" value="data1" />,
    );
    rerender(<SwatchPicker label="Label color" value="dataOther" />);
    expect(
      screen.getByRole("radio", { name: "Gray" }).getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("refuses a choice when disabled", () => {
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <SwatchPicker
        label="Label color"
        disabled
        defaultValue="data1"
        onValueChange={onValueChange}
      />,
    );
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio.getAttribute("aria-disabled")).toBe("true");
    }
    fireEvent.click(screen.getByRole("radio", { name: "Pink" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("takes its field's label and submits the slot under its name", () => {
    render(
      <Field label="Color" name="color">
        <SwatchPicker defaultValue="data2" />
      </Field>,
    );
    const group = screen.getByRole("radiogroup", { name: "Color" });
    expect(group).toBeTruthy();
    const input = document.querySelector<HTMLInputElement>(
      'input[name="color"]:checked',
    );
    expect(input?.value).toBe("data2");
  });
});

describe("ToggleGroup", () => {
  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed");
  const styles = (
    <>
      <Toggle value="bold" icon={iconBold} label="Bold" />
      <Toggle value="italic" icon={iconItalic} label="Italic" />
      <Toggle value="underline" icon={iconUnderline} label="Underline" />
    </>
  );

  it("is a named group that starts empty and presses several at once", () => {
    const onValueChange = vi.fn<(value: Array<string>) => void>();
    render(
      <ToggleGroup label="Text style" multiple onValueChange={onValueChange}>
        {styles}
      </ToggleGroup>,
    );
    expect(screen.getByRole("group", { name: "Text style" })).toBeTruthy();
    expect(pressed("Bold")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    fireEvent.click(screen.getByRole("button", { name: "Underline" }));
    expect(pressed("Bold")).toBe("true");
    expect(pressed("Underline")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith(["bold", "underline"]);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["underline"]);
  });

  it("presses one at a time and lets it go again", () => {
    const onValueChange = vi.fn<(value: string | null) => void>();
    render(
      <ToggleGroup label="Alignment" onValueChange={onValueChange}>
        <Toggle value="start" icon={iconTextAlignStart} label="Align start" />
        <Toggle value="center" icon={iconTextAlignCenter} label="Center" />
      </ToggleGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Align start" }));
    fireEvent.click(screen.getByRole("button", { name: "Center" }));
    expect(pressed("Align start")).toBe("false");
    expect(pressed("Center")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Center" }));
    expect(pressed("Center")).toBe("false");
    expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
      "start",
      "center",
      null,
    ]);
  });

  it("keeps one pressed when required", () => {
    render(
      <ToggleGroup label="Alignment" defaultValue="start" required>
        <Toggle value="start" icon={iconTextAlignStart} label="Align start" />
        <Toggle value="center" icon={iconTextAlignCenter} label="Center" />
      </ToggleGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Align start" }));
    expect(pressed("Align start")).toBe("true");
  });

  it("is one tab stop with the arrow keys between its toggles", async () => {
    render(
      <ToggleGroup label="Text style" multiple defaultValue={["italic"]}>
        {styles}
      </ToggleGroup>,
    );
    const bold = screen.getByRole("button", { name: "Bold" });
    expect(bold.getAttribute("tabindex")).toBe("0");
    expect(
      screen.getByRole("button", { name: "Italic" }).getAttribute("tabindex"),
    ).toBe("-1");
    act(() => bold.focus());
    fireEvent.keyDown(bold, { key: "ArrowRight" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Italic" }),
      ),
    );
    expect(pressed("Italic")).toBe("true");
  });

  it("follows a controlled value", () => {
    const { rerender } = render(
      <ToggleGroup label="Text style" multiple value={["bold"]}>
        {styles}
      </ToggleGroup>,
    );
    rerender(
      <ToggleGroup label="Text style" multiple value={["italic"]}>
        {styles}
      </ToggleGroup>,
    );
    expect(pressed("Bold")).toBe("false");
    expect(pressed("Italic")).toBe("true");
  });

  it("disables every toggle, keeping what is pressed", () => {
    const onValueChange = vi.fn<(value: Array<string>) => void>();
    render(
      <ToggleGroup
        label="Text style"
        multiple
        disabled
        defaultValue={["bold"]}
        onValueChange={onValueChange}
      >
        {styles}
      </ToggleGroup>,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button.hasAttribute("disabled")).toBe(true);
    }
    fireEvent.click(screen.getByRole("button", { name: "Italic" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(pressed("Bold")).toBe("true");
  });
});

describe("Toggle", () => {
  it("is a button named by its visible label that stays pressed", () => {
    const onPressedChange = vi.fn<(pressed: boolean) => void>();
    render(
      <Toggle icon={iconList} onPressedChange={onPressedChange}>
        Show done
      </Toggle>,
    );
    const toggle = screen.getByRole("button", { name: "Show done" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(onPressedChange).toHaveBeenLastCalledWith(true);
  });

  it("names a toggle that shows only its icon by its label", () => {
    render(<Toggle icon={iconBold} label="Bold" defaultPressed />);
    const toggle = screen.getByRole("button", { name: "Bold" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });

  it("does not change while disabled", () => {
    render(<Toggle icon={iconBold} label="Bold" disabled />);
    const toggle = screen.getByRole("button", { name: "Bold" });
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
  });
});

// Fixtures for the chip tests: a list of recent searches that removes
// them, a sort filter on a menu chip, and a router's link.

function Searches({ initial }: { initial: Array<string> }) {
  const [searches, setSearches] = useState(initial);
  const field = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={field} aria-label="Search" />
      {searches.length > 0 && (
        <ChipList label="Recent searches" finalFocus={field}>
          {searches.map((search) => (
            <RemovableChip
              key={search}
              onClick={() => {}}
              onRemove={() =>
                setSearches((all) => all.filter((s) => s !== search))
              }
            >
              {search}
            </RemovableChip>
          ))}
        </ChipList>
      )}
    </>
  );
}

const sorts = [
  { value: "popular", label: "Popular" },
  { value: "newest", label: "Newest" },
  { value: "rating", label: "Rating" },
];

function Sort({ initial = "popular" }: { initial?: string }) {
  const [sort, setSort] = useState(initial);
  const chosen = sorts.find((option) => option.value === sort);
  return (
    <Menu
      trigger={
        <MenuChip
          label="Sort"
          value={chosen?.label}
          active={sort !== "popular"}
        />
      }
    >
      <MenuRadioGroup
        value={sort}
        onValueChange={(value) => setSort(String(value))}
      >
        {sorts.map((option) => (
          <MenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
}

function RouterLink({
  to,
  children,
  ...props
}: ComponentProps<"a"> & { to: string }) {
  return (
    <a data-router="element" {...props} href={to}>
      {children}
    </a>
  );
}

describe("ChipGroup, scrolling", () => {
  const topics = [
    "Botany",
    "Ceramics",
    "Weaving",
    "Glasswork",
    "Printmaking",
    "Woodcut",
  ];

  // happy-dom lays nothing out: give the row a width narrower than its
  // chips, each chip 100px wide side by side, and the row 250px wide.
  const layOut = () => {
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
      function (this: HTMLElement) {
        return this.getAttribute("role") === "group" ? 600 : 0;
      },
    );
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
      function (this: HTMLElement) {
        return this.getAttribute("role") === "group" ? 250 : 0;
      },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const group = this.parentElement;
        const index =
          group === null ? -1 : Array.from(group.children).indexOf(this);
        const left = this.getAttribute("role") === "group" ? 0 : index * 100;
        const width = this.getAttribute("role") === "group" ? 250 : 100;
        return DOMRect.fromRect({ x: left, y: 0, width, height: 32 });
      },
    );
  };

  const row = (props: Partial<ComponentProps<typeof ChipGroup>> = {}) => (
    <ChipGroup label="Topic" overflow="scroll" {...(props as object)}>
      {topics.map((topic) => (
        <Chip key={topic} value={topic}>
          {topic}
        </Chip>
      ))}
    </ChipGroup>
  );

  it("brings the chosen chip into view at once when it opens", () => {
    layOut();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    render(row({ defaultValue: "Woodcut" }));
    // Woodcut sits at 500 to 600: centered, it moves 550 - 125 to the left.
    expect(scrollBy).toHaveBeenCalledWith({ left: 425, behavior: "auto" });
  });

  it("leaves a chosen chip that is already in view where it is", () => {
    layOut();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    render(row({ defaultValue: "Botany" }));
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it("follows the choice smoothly, or at once with reduced motion", () => {
    layOut();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    const reduce = vi.fn(() => ({ matches: false }) as MediaQueryList);
    vi.spyOn(window, "matchMedia").mockImplementation(reduce);
    const { rerender } = render(row({ value: "Botany" }));
    rerender(row({ value: "Glasswork" }));
    expect(scrollBy).toHaveBeenLastCalledWith({
      left: 225,
      behavior: "smooth",
    });
    reduce.mockImplementation(() => ({ matches: true }) as MediaQueryList);
    rerender(row({ value: "Woodcut" }));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 425, behavior: "auto" });
  });

  it("brings the chosen chip back into view at once when the chips change", () => {
    layOut();
    const scrollBy = vi
      .spyOn(Element.prototype, "scrollBy")
      .mockImplementation(() => {});
    const swapped = (list: Array<string>) => (
      <ChipGroup label="Topic" overflow="scroll" value="Ceramics">
        {list.map((topic) => (
          <Chip key={topic} value={topic}>
            {topic}
          </Chip>
        ))}
      </ChipGroup>
    );
    const { rerender } = render(swapped(topics));
    // Ceramics, second, is in view: nothing moves.
    expect(scrollBy).not.toHaveBeenCalled();
    // Another list with Ceramics fifth, at 400 to 500, the same choice.
    rerender(swapped(["Pottery", "Quilting", "Etching", "Mosaic", "Ceramics"]));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 325, behavior: "auto" });
    // A render that leaves the chips as they were leaves the row alone.
    scrollBy.mockClear();
    rerender(swapped(["Pottery", "Quilting", "Etching", "Mosaic", "Ceramics"]));
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it("drags with a mouse, and the release is not a click", () => {
    layOut();
    render(row());
    const group = screen.getByRole("group", { name: "Topic" });
    const comedy = screen.getByRole("button", { name: "Ceramics" });
    const pointer = { pointerId: 1, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(comedy, { ...pointer, clientX: 150 });
    fireEvent.pointerMove(comedy, { ...pointer, clientX: 90 });
    expect(group.scrollLeft).toBe(60);
    fireEvent.pointerUp(comedy, { ...pointer, clientX: 90 });
    fireEvent.click(comedy);
    expect(comedy.getAttribute("aria-pressed")).toBe("false");
    // A press that does not move is a click as usual.
    fireEvent.pointerDown(comedy, { ...pointer, clientX: 150 });
    fireEvent.pointerUp(comedy, { ...pointer, clientX: 151 });
    fireEvent.click(comedy);
    expect(comedy.getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves touch to the browser's own scrolling", () => {
    layOut();
    render(row());
    const group = screen.getByRole("group", { name: "Topic" });
    const comedy = screen.getByRole("button", { name: "Ceramics" });
    const pointer = { pointerId: 2, pointerType: "touch", button: 0 };
    fireEvent.pointerDown(comedy, { ...pointer, clientX: 150 });
    fireEvent.pointerMove(comedy, { ...pointer, clientX: 60 });
    expect(group.scrollLeft).toBe(0);
  });

  it("still moves between chips with arrow keys", async () => {
    render(row({ defaultValue: "Botany" }));
    const drama = screen.getByRole("button", { name: "Botany" });
    act(() => drama.focus());
    fireEvent.keyDown(drama, { key: "ArrowRight" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Ceramics" }),
      ),
    );
  });
});

describe("RemovableChip", () => {
  it("is named by its label, with a remove button named after it", () => {
    const onRemove = vi.fn();
    render(<RemovableChip onRemove={onRemove}>Botany</RemovableChip>);
    expect(screen.getByText("Botany")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove Botany" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("removes with Delete or Backspace", () => {
    const onRemove = vi.fn();
    render(
      <RemovableChip onRemove={onRemove} onClick={() => {}}>
        Botany
      </RemovableChip>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Remove Botany" }), {
      key: "Delete",
    });
    fireEvent.keyDown(screen.getByRole("button", { name: "Botany" }), {
      key: "Backspace",
    });
    fireEvent.keyDown(screen.getByRole("button", { name: "Botany" }), {
      key: "Enter",
    });
    expect(onRemove).toHaveBeenCalledTimes(2);
  });

  it("runs its label as a button when given onClick", () => {
    const onClick = vi.fn();
    render(
      <RemovableChip onRemove={() => {}} onClick={onClick}>
        quiet harbor
      </RemovableChip>,
    );
    fireEvent.click(screen.getByRole("button", { name: "quiet harbor" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("names the remove button from textValue or removeLabel", () => {
    render(
      <>
        <RemovableChip onRemove={() => {}} textValue="Before 1990">
          <strong>Before</strong> 1990
        </RemovableChip>
        <RemovableChip
          onRemove={() => {}}
          removeLabel="Forget the search for owls"
        >
          owls
        </RemovableChip>
      </>,
    );
    expect(
      screen.getByRole("button", { name: "Remove Before 1990" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Forget the search for owls" }),
    ).toBeTruthy();
  });

  it("does nothing while disabled", () => {
    const onRemove = vi.fn();
    render(
      <RemovableChip onRemove={onRemove} disabled>
        Botany
      </RemovableChip>,
    );
    const remove = screen.getByRole("button", { name: "Remove Botany" });
    expect(remove.hasAttribute("disabled")).toBe(true);
    fireEvent.keyDown(remove, { key: "Delete" });
    expect(onRemove).not.toHaveBeenCalled();
  });
});

describe("ChipList", () => {
  const remove = (name: string) => {
    const button = screen.getByRole("button", { name: `Remove ${name}` });
    act(() => button.focus());
    fireEvent.keyDown(button, { key: "Delete" });
  };

  it("is a named list with one item per chip", () => {
    render(<Searches initial={["owls", "lighthouses"]} />);
    const list = screen.getByRole("list", { name: "Recent searches" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
  });

  it("moves focus to the same control on the chip that takes the removed one's place", () => {
    render(<Searches initial={["owls", "lighthouses", "tides"]} />);
    remove("lighthouses");
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Remove tides" }),
    );
  });

  it("moves focus to the chip before when the last one goes", () => {
    render(<Searches initial={["owls", "lighthouses"]} />);
    const label = screen.getByRole("button", { name: "lighthouses" });
    act(() => label.focus());
    fireEvent.keyDown(label, { key: "Backspace" });
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "owls" }),
    );
  });

  it("moves focus to finalFocus when the list empties and leaves", () => {
    render(<Searches initial={["owls"]} />);
    remove("owls");
    expect(screen.queryByRole("list")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Search" }),
    );
  });

  it("holds links as a list of chips", () => {
    render(
      <ChipList label="Topics">
        <LinkChip href="/botany">Botany</LinkChip>
        <LinkChip href="/ceramics" current>
          Ceramics
        </LinkChip>
      </ChipList>,
    );
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/botany",
      "/ceramics",
    ]);
    expect(links[1]?.getAttribute("aria-current")).toBe("page");
    expect(links[0]?.hasAttribute("aria-current")).toBe(false);
  });
});

describe("LinkChip", () => {
  it("renders a router's link from an element", () => {
    render(
      <LinkChip href="/elsewhere" render={<RouterLink to="/botany" />}>
        Botany
      </LinkChip>,
    );
    const link = screen.getByRole("link", { name: "Botany" });
    expect(link.getAttribute("data-router")).toBe("element");
    expect(link.getAttribute("href")).toBe("/botany");
    expect(link.className).not.toBe("");
  });

  it("renders a router's link from AppShell's renderLink function", () => {
    const renderLink = ({ children, ...props }: ComponentProps<"a">) => (
      <a data-router="function" {...props}>
        {children}
      </a>
    );
    render(
      <LinkChip href="/botany" render={renderLink}>
        Botany
      </LinkChip>,
    );
    const link = screen.getByRole("link", { name: "Botany" });
    expect(link.getAttribute("data-router")).toBe("function");
    expect(link.getAttribute("href")).toBe("/botany");
  });
});

describe("MenuChip", () => {
  it("is a menu button named by its label and its value", () => {
    render(<Sort />);
    const chip = screen.getByRole("button", { name: "Sort: Popular" });
    expect(chip.getAttribute("aria-haspopup")).toBe("menu");
    expect(chip.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens its menu and shows the option chosen there", async () => {
    render(<Sort />);
    fireEvent.click(screen.getByRole("button", { name: "Sort: Popular" }));
    const newest = await screen.findByRole("menuitemradio", {
      name: "Newest",
    });
    fireEvent.click(newest);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sort: Newest" })).toBeTruthy(),
    );
  });

  it("opens from the keyboard", async () => {
    render(<Sort initial="rating" />);
    const chip = screen.getByRole("button", { name: "Sort: Rating" });
    act(() => chip.focus());
    fireEvent.keyDown(chip, { key: "ArrowDown" });
    expect(await screen.findByRole("menu")).toBeTruthy();
  });

  it("shows its label while there is no value, and can show both", () => {
    render(
      <>
        <MenuChip label="Year" />
        <MenuChip label="Status" value="Open" showLabel />
      </>,
    );
    expect(screen.getByRole("button", { name: "Year" })).toBeTruthy();
    const status = screen.getByRole("button", { name: "Status: Open" });
    expect(status.textContent).toBe("Status: Open");
  });

  it("can be disabled", () => {
    render(<MenuChip label="Year" disabled />);
    expect(
      screen.getByRole("button", { name: "Year" }).hasAttribute("disabled"),
    ).toBe(true);
  });
});
