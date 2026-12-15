import * as stylex from "@stylexjs/stylex";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./button.tsx";
import { CodeField } from "./code-field.tsx";
import { control } from "./control.ts";
import { DropZone } from "./drop-zone.tsx";
import { Field } from "./field.tsx";
import { FileInput, FileTrigger } from "./file-input.tsx";
import type { FileRejection } from "./files.ts";
import { Form } from "./form.tsx";
import { InlineEdit } from "./inline-edit.tsx";
import { Input } from "./input.tsx";
import { NumberField } from "./number-field.tsx";
import { Select } from "./select.tsx";
import { Slider } from "./slider.tsx";
import { TagInput } from "./tag-input.tsx";
import { Textarea } from "./textarea.tsx";
import { ThemeScope } from "./theme-scope.tsx";

afterEach(cleanup);

const describedBy = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .filter(Boolean);

const regions = [
  { value: "north", label: "North" },
  { value: "south", label: "South" },
];

describe("Textarea", () => {
  it("is a labeled textarea with the rows asked for", () => {
    render(
      <Field label="Notes">
        <Textarea rows={5} />
      </Field>,
    );
    const textarea = screen.getByLabelText("Notes");
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea.getAttribute("rows")).toBe("5");
  });

  it("is invalid with its field's error", () => {
    render(
      <Field label="Notes" error="Keep notes under 500 characters.">
        <Textarea />
      </Field>,
    );
    expect(screen.getByLabelText("Notes").getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("looks read-only when read-only, as Input does", () => {
    render(
      <Field label="Notes">
        <Textarea defaultValue="Imported from the archive." readOnly />
      </Field>,
    );
    const textarea = screen.getByLabelText("Notes");
    const classes = stylex.props(control.readOnly).className?.split(" ") ?? [];
    expect(classes.length).toBeGreaterThan(0);
    for (const name of classes) {
      expect(textarea.classList).toContain(name);
    }
  });
});

describe("Select", () => {
  it("is labeled by its field and shows the placeholder", () => {
    render(
      <Field label="Region">
        <Select items={regions} placeholder="Choose a region" />
      </Field>,
    );
    expect(screen.getByRole("combobox", { name: "Region" })).toBeTruthy();
    expect(screen.getByText("Choose a region")).toBeTruthy();
  });

  it("shows the label of its value, not the value", () => {
    render(
      <Field label="Region">
        <Select items={regions} defaultValue="south" />
      </Field>,
    );
    expect(
      screen.getByRole("combobox", { name: "Region" }).textContent,
    ).toContain("South");
  });

  it("does not open when read-only", async () => {
    render(
      <Field label="Region">
        <Select items={regions} defaultValue="south" readOnly />
      </Field>,
    );
    const trigger = screen.getByRole("combobox", { name: "Region" });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).not.toBe("true");
  });
});

describe("ThemeScope", () => {
  it("sets its theme and keeps a select's list inside it", async () => {
    render(
      <ThemeScope theme="dark" data-testid="scope">
        <Field label="Region">
          <Select items={regions} />
        </Field>
      </ThemeScope>,
    );
    const scope = screen.getByTestId("scope");
    expect(scope.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(screen.getByRole("combobox", { name: "Region" }));
    const list = await screen.findByRole("listbox");
    expect(scope.contains(list)).toBe(true);
  });
});

describe("Form", () => {
  it("marks a required field invalid on submit", async () => {
    render(
      <Form>
        <Field label="Contact email">
          <Input required />
        </Field>
        <button type="submit">Submit</button>
      </Form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() =>
      expect(
        screen.getByLabelText("Contact email").getAttribute("aria-invalid"),
      ).toBe("true"),
    );
  });

  it("shows the field's own message for a failed constraint", async () => {
    render(
      <Form>
        <Field
          label="Contact email"
          messages={{ valueMissing: "Enter an email for the digest." }}
        >
          <Input type="email" required />
        </Field>
        <button type="submit">Submit</button>
      </Form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(
      await screen.findByText("Enter an email for the digest."),
    ).toBeTruthy();
  });

  it("shows a server error on a field with its own messages", () => {
    render(
      <Form errors={{ email: "Another account uses this email." }}>
        <Field
          label="Contact email"
          messages={{ valueMissing: "Enter an email for the digest." }}
        >
          <Input
            name="email"
            type="email"
            required
            defaultValue="ana@example.com"
          />
        </Field>
      </Form>,
    );
    const input = screen.getByLabelText("Contact email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Another account uses this email.")).toBeTruthy();
    expect(describedBy(input)).toContain("Another account uses this email.");
  });
});

describe("NumberField", () => {
  it("is labeled by its field and described by its error", () => {
    render(
      <Field label="Guests" error="Invite at most 12.">
        <NumberField defaultValue={14} />
      </Field>,
    );
    const input = screen.getByLabelText<HTMLInputElement>("Guests");
    expect(input.value).toBe("14");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("steps with its buttons and stops at its bounds", () => {
    const onValueChange = vi.fn();
    render(
      <NumberField
        aria-label="Guests"
        defaultValue={2}
        min={1}
        max={3}
        onValueChange={onValueChange}
      />,
    );
    const more = screen.getByRole("button", { name: "Increase" });
    fireEvent.pointerDown(more, { pointerType: "mouse", button: 0 });
    fireEvent.pointerUp(more, { pointerType: "mouse", button: 0 });
    expect(onValueChange).toHaveBeenLastCalledWith(3);
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Guests" }).value,
    ).toBe("3");
    expect(more.hasAttribute("disabled")).toBe(true);
  });

  it("fills in the text color with a solid thumb when neutral", () => {
    const drawn = (tone: "accent" | "neutral") => {
      const { container, unmount } = render(
        <Slider aria-label="Volume" defaultValue={40} tone={tone} />,
      );
      const thumb = container.querySelector("[data-slider-thumb]");
      // The fill is the track's first child, the thumb its last.
      const fill = thumb?.parentElement?.firstElementChild;
      const classes = {
        fill: fill?.className ?? "",
        thumb: thumb?.className ?? "",
      };
      unmount();
      return classes;
    };
    const accent = drawn("accent");
    const neutral = drawn("neutral");
    expect(neutral.fill).not.toBe(accent.fill);
    expect(neutral.thumb).not.toBe(accent.thumb);
    // Accent is the default.
    const { container } = render(
      <Slider aria-label="Volume" defaultValue={40} />,
    );
    expect(container.querySelector("[data-slider-thumb]")?.className).toBe(
      accent.thumb,
    );
  });

  it("steps with the arrow, Page, Home and End keys", () => {
    const onValueChange = vi.fn();
    render(
      <NumberField
        aria-label="Guests"
        defaultValue={5}
        min={0}
        max={40}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Guests" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onValueChange).toHaveBeenLastCalledWith(6);
    fireEvent.keyDown(input, { key: "PageUp" });
    expect(onValueChange).toHaveBeenLastCalledWith(16);
    fireEvent.keyDown(input, { key: "PageDown" });
    expect(onValueChange).toHaveBeenLastCalledWith(6);
    fireEvent.keyDown(input, { key: "End" });
    expect(onValueChange).toHaveBeenLastCalledWith(40);
    fireEvent.keyDown(input, { key: "Home" });
    expect(onValueChange).toHaveBeenLastCalledWith(0);
  });

  it("writes the value with Intl options", () => {
    render(
      <NumberField
        aria-label="Offset"
        defaultValue={0.5}
        step={0.1}
        locale="en-US"
        format={{ signDisplay: "exceptZero", minimumFractionDigits: 1 }}
      />,
    );
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Offset" }).value,
    ).toBe("+0.5");
  });

  it("shows formatValue's text as a spin button that cannot be typed in", () => {
    const onValueChange = vi.fn();
    render(
      <NumberField
        aria-label="Speed"
        defaultValue={1}
        min={0.5}
        max={2}
        step={0.25}
        formatValue={(speed) => `${speed}×`}
        onValueChange={onValueChange}
      />,
    );
    const input = screen.getByRole<HTMLInputElement>("spinbutton", {
      name: "Speed",
    });
    expect(input.value).toBe("1×");
    expect(input.readOnly).toBe(true);
    expect(input.getAttribute("aria-valuetext")).toBe("1×");
    expect(input.getAttribute("aria-valuemax")).toBe("2");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onValueChange).toHaveBeenLastCalledWith(1.25);
    expect(input.value).toBe("1.25×");
    expect(input.getAttribute("aria-valuenow")).toBe("1.25");
  });

  it("follows a controlled value", () => {
    const { rerender } = render(
      <NumberField aria-label="Guests" value={4} onValueChange={() => {}} />,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Guests",
    });
    expect(input.value).toBe("4");
    rerender(
      <NumberField aria-label="Guests" value={9} onValueChange={() => {}} />,
    );
    expect(input.value).toBe("9");
  });

  it("does not step when disabled", () => {
    render(
      <Field label="Guests" disabled>
        <NumberField defaultValue={4} />
      </Field>,
    );
    expect(screen.getByLabelText("Guests").hasAttribute("disabled")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Increase" }).hasAttribute("disabled"),
    ).toBe(true);
  });
});

describe("Slider", () => {
  const thumb = (name: string) =>
    screen.getByRole<HTMLInputElement>("slider", { name });

  it("is a slider named by its field, with its value", () => {
    render(
      <Field label="Volume">
        <Slider defaultValue={40} />
      </Field>,
    );
    const input = screen.getByRole("slider");
    expect(input.getAttribute("aria-labelledby")).toBeTruthy();
    expect(
      document.getElementById(input.getAttribute("aria-labelledby") ?? "")
        ?.textContent,
    ).toBe("Volume");
    expect(input.getAttribute("aria-valuenow")).toBe("40");
  });

  it("steps with the arrow, Page, Home and End keys", () => {
    const onValueChange = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={40}
        step={5}
        largeStep={20}
        onValueChange={onValueChange}
      />,
    );
    const input = thumb("Volume");
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    fireEvent.keyDown(input, { key: "PageUp" });
    expect(onValueChange).toHaveBeenLastCalledWith(65);
    fireEvent.keyDown(input, { key: "PageDown" });
    expect(onValueChange).toHaveBeenLastCalledWith(45);
    fireEvent.keyDown(input, { key: "End" });
    expect(onValueChange).toHaveBeenLastCalledWith(100);
    fireEvent.keyDown(input, { key: "Home" });
    expect(onValueChange).toHaveBeenLastCalledWith(0);
  });

  it("cuts the track at each cut inside it, leaving the thumb whole", () => {
    const { container } = render(
      <Slider
        aria-label="Seek"
        defaultValue={10}
        max={200}
        cuts={[0, 50, 150, 200]}
      />,
    );
    const rail = container.querySelector<HTMLElement>("[data-slider-cuts]");
    // The ends are no cuts: a gap at 25% and one at 75%.
    expect(rail?.dataset.sliderCuts).toBe("2");
    const mask = rail?.style.maskImage ?? "";
    expect(mask).toContain("transparent calc(25% - 2px)");
    expect(mask).toContain("transparent calc(75% + 2px)");
    expect(mask).not.toContain("calc(0%");
    expect(rail?.contains(thumb("Seek"))).toBe(false);
  });

  it("draws no cut layer without cuts", () => {
    const { container } = render(
      <Slider aria-label="Seek" defaultValue={10} />,
    );
    expect(container.querySelector("[data-slider-cuts]")).toBeNull();
  });

  it("writes the value with formatValue for assistive technology", () => {
    render(
      <Slider
        aria-label="Position"
        defaultValue={75}
        max={600}
        formatValue={(seconds) =>
          `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        }
      />,
    );
    expect(thumb("Position").getAttribute("aria-valuetext")).toBe("1:15");
  });

  it("has two named thumbs in range mode that move separately", () => {
    const onValueChange = vi.fn();
    render(
      <Slider
        aria-label="Price"
        defaultValue={[20, 80]}
        onValueChange={onValueChange}
      />,
    );
    const low = thumb("Price, minimum");
    const high = thumb("Price, maximum");
    expect(low.getAttribute("aria-valuenow")).toBe("20");
    expect(high.getAttribute("aria-valuenow")).toBe("80");
    fireEvent.keyDown(high, { key: "ArrowLeft" });
    expect(onValueChange).toHaveBeenLastCalledWith([20, 79]);
  });

  it("is vertical when asked", () => {
    render(
      <Slider
        aria-label="Month"
        orientation="vertical"
        defaultValue={3}
        max={11}
      />,
    );
    expect(thumb("Month").getAttribute("aria-orientation")).toBe("vertical");
  });

  it("follows a controlled value", () => {
    const { rerender } = render(<Slider aria-label="Volume" value={10} />);
    expect(thumb("Volume").getAttribute("aria-valuenow")).toBe("10");
    rerender(<Slider aria-label="Volume" value={60} />);
    expect(thumb("Volume").getAttribute("aria-valuenow")).toBe("60");
  });

  it("labels its marks", () => {
    render(
      <Slider
        aria-label="Year"
        min={2020}
        max={2026}
        defaultValue={2024}
        marks={[
          { value: 2020, label: "2020" },
          2023,
          { value: 2026, label: "2026" },
        ]}
      />,
    );
    expect(screen.getByText("2020")).toBeTruthy();
    expect(screen.getByText("2026")).toBeTruthy();
  });

  it("leaves a vertical touch swipe to the page, and scrubs along the track", () => {
    const onValueChange = vi.fn();
    const onValueCommitted = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={50}
        onValueChange={onValueChange}
        onValueCommitted={onValueCommitted}
      />,
    );
    const track = document.querySelector("[data-slider-thumb]")
      ?.parentElement as HTMLElement;
    const control = track.parentElement as HTMLElement;
    vi.spyOn(control, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 44 }),
    );
    const touch = { pointerType: "touch", pointerId: 7, button: 0 };
    // A swipe that turns vertical: the browser scrolls and cancels it.
    fireEvent.pointerDown(track, { ...touch, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(track, { ...touch, clientX: 22, clientY: 60 });
    fireEvent.pointerCancel(track, touch);
    expect(onValueChange).not.toHaveBeenCalled();
    // A swipe along the track scrubs from where the finger is.
    fireEvent.pointerDown(track, { ...touch, clientX: 100, clientY: 20 });
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(track, { ...touch, clientX: 150, clientY: 22 });
    expect(onValueChange).toHaveBeenLastCalledWith(75);
    fireEvent.pointerUp(track, { ...touch, clientX: 150, clientY: 22 });
    expect(onValueCommitted).toHaveBeenLastCalledWith(75);
    // A tap lands on release.
    fireEvent.pointerDown(track, { ...touch, clientX: 40, clientY: 20 });
    fireEvent.pointerUp(track, { ...touch, clientX: 40, clientY: 20 });
    expect(onValueChange).toHaveBeenLastCalledWith(20);
  });

  it("does not move when disabled", () => {
    const onValueChange = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        disabled
        defaultValue={40}
        onValueChange={onValueChange}
      />,
    );
    const input = thumb("Volume");
    expect(input.disabled).toBe(true);
    fireEvent.keyDown(input, { key: "ArrowRight" });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("CodeField", () => {
  const slots = () => screen.getAllByRole<HTMLInputElement>("textbox");

  it("takes its field's label, names each slot and asks for digits", () => {
    render(
      <Field label="Code on the screen">
        <CodeField length={9} groups={[3, 3, 3]} />
      </Field>,
    );
    const [first, second] = slots();
    expect(slots()).toHaveLength(9);
    // The group and its first slot both carry the field's name.
    expect(screen.getAllByLabelText("Code on the screen")).toContain(first);
    expect(second?.getAttribute("aria-label")).toBe("Digit 2 of 9");
    expect(first?.getAttribute("inputmode")).toBe("numeric");
    expect(first?.getAttribute("autocomplete")).toBe("one-time-code");
  });

  it("is named by aria-label without a field", () => {
    render(<CodeField length={4} aria-label="Pairing code" />);
    expect(screen.getAllByLabelText("Pairing code")).toContain(slots()[0]);
  });

  it("moves to the next slot as each digit is typed", () => {
    const onValueChange = vi.fn();
    render(
      <CodeField length={4} aria-label="Code" onValueChange={onValueChange} />,
    );
    const [first, second] = slots();
    first?.focus();
    fireEvent.change(first as HTMLInputElement, { target: { value: "4" } });
    expect(onValueChange).toHaveBeenLastCalledWith("4");
    return waitFor(() => expect(document.activeElement).toBe(second));
  });

  it("fills every slot from a code typed as it is printed, and says it is complete", () => {
    const onValueComplete = vi.fn();
    render(
      <CodeField
        length={9}
        groups={[3, 3, 3]}
        aria-label="Code"
        onValueComplete={onValueComplete}
      />,
    );
    fireEvent.change(slots()[0] as HTMLInputElement, {
      target: { value: "418 207-935" },
    });
    expect(
      slots()
        .map((slot) => slot.value)
        .join(""),
    ).toBe("418207935");
    expect(onValueComplete).toHaveBeenCalledWith("418207935");
  });

  it("drops letters from a numeric code", () => {
    render(<CodeField length={4} aria-label="Code" />);
    fireEvent.change(slots()[0] as HTMLInputElement, {
      target: { value: "a1b2" },
    });
    expect(
      slots()
        .map((slot) => slot.value)
        .join(""),
    ).toBe("12");
  });

  it("marks its slots invalid with its field's error or its own flag", () => {
    const { rerender } = render(
      <Field label="Code" error="No screen is showing this code.">
        <CodeField length={4} />
      </Field>,
    );
    expect(slots()[0]?.getAttribute("aria-invalid")).toBe("true");
    rerender(<CodeField length={4} aria-label="Code" invalid />);
    expect(slots()[3]?.getAttribute("aria-invalid")).toBe("true");
  });
});

describe("InlineEdit", () => {
  it("opens a field with the text from its pencil and saves it on Enter", async () => {
    const onSave = vi.fn();
    render(
      <InlineEdit value="Den screen" label="Device name" onSave={onSave} />,
    );
    expect(screen.getByText("Den screen")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const field = screen.getByRole("textbox", { name: "Device name" });
    expect((field as HTMLInputElement).value).toBe("Den screen");
    await waitFor(() => expect(document.activeElement).toBe(field));
    fireEvent.change(field, { target: { value: "  Hall screen " } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onSave).toHaveBeenCalledWith("Hall screen");
    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: "Device name" })).toBe(null),
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Rename" }),
    );
  });

  it("puts the text back on Escape without saving", () => {
    const onSave = vi.fn();
    render(
      <InlineEdit
        value="Den screen"
        label="Device name"
        onSave={onSave}
        defaultEditing
      />,
    );
    const field = screen.getByRole("textbox", { name: "Device name" });
    fireEvent.change(field, { target: { value: "Something else" } });
    fireEvent.keyDown(field, { key: "Escape" });
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Den screen")).toBeTruthy();
  });

  it("does not save an empty name, nor call onSave for an unchanged one", () => {
    const onSave = vi.fn();
    render(
      <InlineEdit
        value="Den screen"
        label="Device name"
        onSave={onSave}
        defaultEditing
      />,
    );
    const field = screen.getByRole("textbox", { name: "Device name" });
    fireEvent.change(field, { target: { value: "   " } });
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled,
    ).toBe(true);
    fireEvent.change(field, { target: { value: "Den screen" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox")).toBe(null);
  });

  it("stays open and busy while saving, and shows why a save failed", async () => {
    let fail: (reason: unknown) => void = () => {};
    render(
      <InlineEdit
        value="Den screen"
        label="Device name"
        defaultEditing
        onSave={() =>
          new Promise((_, reject) => {
            fail = reject;
          })
        }
      />,
    );
    const field = screen.getByRole("textbox", { name: "Device name" });
    fireEvent.change(field, { target: { value: "Hall screen" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Save" }).getAttribute("aria-busy"),
      ).toBe("true"),
    );
    expect(field.hasAttribute("readonly")).toBe(true);
    fail(new Error("That name is taken."));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("That name is taken.");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect((field as HTMLInputElement).value).toBe("Hall screen");
  });

  it("follows a controlled editing state, without a pencil", () => {
    const onEditingChange = vi.fn();
    const { rerender } = render(
      <InlineEdit
        value="Spare key"
        label="Key name"
        onSave={() => {}}
        editing={false}
        editButton={false}
        onEditingChange={onEditingChange}
      />,
    );
    expect(screen.queryByRole("button", { name: "Rename" })).toBe(null);
    rerender(
      <InlineEdit
        value="Spare key"
        label="Key name"
        onSave={() => {}}
        editing
        editButton={false}
        onEditingChange={onEditingChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onEditingChange).toHaveBeenCalledWith(false);
  });
});

function photo(name: string, size = 2000, type = "image/png"): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("FileInput", () => {
  it("is a file input named by its field, saying nothing is chosen", () => {
    render(
      <Field label="Site plan">
        <FileInput accept=".pdf" required />
      </Field>,
    );
    const input = screen.getByLabelText<HTMLInputElement>("Site plan");
    expect(input.type).toBe("file");
    expect(input.required).toBe(true);
    expect(input.accept).toBe(".pdf");
    expect(screen.getByText("Choose file")).toBeTruthy();
    expect(screen.getByText("No file chosen")).toBeTruthy();
  });

  it("shows what was chosen and hands it back", () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Photos">
        <FileInput multiple onValueChange={onValueChange} />
      </Field>,
    );
    const input = screen.getByLabelText("Photos");
    fireEvent.change(input, {
      target: { files: [photo("north-bed.png"), photo("terrace.png")] },
    });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0]?.[0]).toHaveLength(2);
    expect(screen.getByText("north-bed.png")).toBeTruthy();
    expect(screen.getByText("and 1 more")).toBeTruthy();
    expect(screen.getByText("Choose files")).toBeTruthy();
  });

  it("turns away a file that breaks the rules, saying why", () => {
    const onValueChange = vi.fn();
    const onReject = vi.fn();
    render(
      <Field label="Photo">
        <FileInput
          accept="image/png"
          maxSize={1000}
          onValueChange={onValueChange}
          onReject={onReject}
        />
      </Field>,
    );
    fireEvent.change(screen.getByLabelText("Photo"), {
      target: { files: [photo("orchard.png", 5000)] },
    });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onReject.mock.calls[0]?.[0][0].message).toBe(
      "orchard.png must be smaller than 1 kB.",
    );
    expect(screen.getByText("No file chosen")).toBeTruthy();
  });

  it("clears the choice and returns focus to the input", () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Photo">
        <FileInput
          defaultValue={[photo("plot.png")]}
          onValueChange={onValueChange}
        />
      </Field>,
    );
    expect(screen.getByText("plot.png")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove file" }));
    expect(onValueChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByText("No file chosen")).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Photo"));
  });

  it("takes its field's disabled state and offers no clear", () => {
    render(
      <Field label="Photo" disabled>
        <FileInput defaultValue={[photo("plot.png")]} />
      </Field>,
    );
    expect(screen.getByLabelText<HTMLInputElement>("Photo").disabled).toBe(
      true,
    );
    expect(screen.queryByRole("button", { name: "Remove file" })).toBeNull();
  });
});

describe("FileTrigger", () => {
  it("opens the dialog from its control and checks what comes back", () => {
    const onSelect =
      vi.fn<(accepted: Array<File>, rejected: Array<FileRejection>) => void>();
    const { container } = render(
      <FileTrigger accept="image/*" onSelect={onSelect}>
        <Button>Add photos</Button>
      </FileTrigger>,
    );
    const input = container.querySelector(
      "input[type=file]",
    ) as HTMLInputElement;
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Add photos" }));
    expect(click).toHaveBeenCalled();
    fireEvent.change(input, {
      target: {
        files: [photo("bed.png"), photo("notes.txt", 10, "text/plain")],
      },
    });
    const [accepted, rejected] = onSelect.mock.calls[0] ?? [[], []];
    expect(accepted.map((f) => f.name)).toEqual(["bed.png"]);
    expect(rejected[0]?.message).toBe("notes.txt must be an image.");
  });
});

describe("DropZone", () => {
  function drop(target: Element, files: Array<File>) {
    fireEvent.drop(target, {
      dataTransfer: {
        files,
        types: ["Files"],
        items: files.map((f) => ({ kind: "file", type: f.type })),
      },
    });
  }

  it("describes its rules on the button that opens the dialog", () => {
    render(
      <DropZone
        accept="image/png,image/jpeg"
        maxSize={5_000_000}
        onFiles={() => {}}
      />,
    );
    const button = screen.getByRole("button", { name: "Choose files" });
    const hint = document.getElementById(
      button.getAttribute("aria-describedby") ?? "",
    );
    expect(hint?.textContent).toMatch(/^PNG or JPG, up to 5/);
  });

  it("hands back dropped files, and lists and announces the ones turned away", () => {
    const onFiles = vi.fn();
    const { container } = render(
      <DropZone accept="image/png" onFiles={onFiles} />,
    );
    const zone = container.firstElementChild as Element;
    drop(zone, [photo("bed.png"), photo("plan.pdf", 100, "application/pdf")]);
    const [accepted, rejected] = onFiles.mock.calls[0] ?? [];
    expect(accepted).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(screen.getByText("plan.pdf must be a PNG.")).toBeTruthy();
    const live = container.querySelector("[aria-live=polite]");
    expect(live?.textContent).toBe("Added bed.png. plan.pdf must be a PNG.");
  });

  it("says before the drop that a dragged file will be turned away", () => {
    const { container } = render(
      <DropZone accept="image/png" onFiles={() => {}} />,
    );
    const zone = container.firstElementChild as Element;
    fireEvent.dragEnter(zone, {
      dataTransfer: {
        types: ["Files"],
        items: [{ kind: "file", type: "text/csv" }],
      },
    });
    expect(zone.getAttribute("data-drag")).toBe("reject");
    expect(screen.getByText("PNG only")).toBeTruthy();
    fireEvent.dragLeave(zone);
    expect(zone.getAttribute("data-drag")).toBe("page");
  });

  it("takes one file when it takes one", () => {
    const onFiles = vi.fn();
    const { container } = render(
      <DropZone multiple={false} onFiles={onFiles} />,
    );
    drop(container.firstElementChild as Element, [
      photo("a.png"),
      photo("b.png"),
    ]);
    const [accepted, rejected] = onFiles.mock.calls[0] ?? [];
    expect(accepted).toHaveLength(1);
    expect(rejected[0].code).toBe("too-many-files");
  });

  it("takes nothing while disabled", () => {
    const onFiles = vi.fn();
    const { container } = render(<DropZone disabled onFiles={onFiles} />);
    drop(container.firstElementChild as Element, [photo("a.png")]);
    expect(onFiles).not.toHaveBeenCalled();
    expect(
      screen.getByRole<HTMLButtonElement>("button", {
        name: "Choose files",
      }).disabled,
    ).toBe(true);
  });
});

describe("TagInput", () => {
  const email = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || "Enter a full email address.";

  const entries = () =>
    Array.from(document.querySelectorAll("[data-tag-input] button[tabindex]"))
      .filter((button) => !button.hasAttribute("aria-label"))
      .map((button) => button.textContent);

  it("is labeled by its field and adds an entry on Enter or a comma", () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Invite">
        <TagInput onValueChange={onValueChange} placeholder="Add an email" />
      </Field>,
    );
    const input = screen.getByLabelText("Invite");
    expect(input.getAttribute("placeholder")).toBe("Add an email");
    fireEvent.change(input, { target: { value: "ana@northwind.test" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onValueChange).toHaveBeenLastCalledWith(["ana@northwind.test"]);
    fireEvent.change(input, { target: { value: "theo@northwind.test," } });
    expect(onValueChange).toHaveBeenLastCalledWith([
      "ana@northwind.test",
      "theo@northwind.test",
    ]);
    expect((input as HTMLInputElement).value).toBe("");
    expect(input.hasAttribute("placeholder")).toBe(false);
    expect(
      screen.getByRole("button", { name: "Remove theo@northwind.test" }),
    ).toBeTruthy();
  });

  it("splits a pasted list and skips duplicates in any case", () => {
    render(<TagInput aria-label="Tags" defaultValue={["Botany"]} />);
    const input = screen.getByLabelText("Tags");
    fireEvent.paste(input, {
      clipboardData: { getData: () => "ferns; mosses\nbotany, lichens" },
    });
    expect(entries()).toEqual(["Botany", "ferns", "mosses", "lichens"]);
    expect(screen.getByRole("status").textContent).toBe(
      "Added 3. botany is already added.",
    );
  });

  it("keeps text past max in the field", () => {
    render(<TagInput aria-label="Tags" max={2} />);
    const input = screen.getByLabelText("Tags");
    fireEvent.paste(input, { clipboardData: { getData: () => "a, b, c" } });
    expect(entries()).toEqual(["a", "b"]);
    expect((input as HTMLInputElement).value).toBe("c");
    expect(screen.getByText("You can add up to 2.")).toBeTruthy();
  });

  it("keeps an entry that is not valid, says why, and blocks the form", async () => {
    const onFormSubmit = vi.fn();
    render(
      <Form onFormSubmit={onFormSubmit}>
        <Field label="Invite">
          <TagInput validate={email} defaultValue={["ana@northwind.test"]} />
        </Field>
        <button type="submit">Send</button>
      </Form>,
    );
    const input = screen.getByLabelText("Invite");
    fireEvent.change(input, { target: { value: "theo@north" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(entries()).toEqual(["ana@northwind.test", "theo@north"]);
    const entry = screen.getByRole("button", { name: "theo@north" });
    expect(describedBy(entry)).toEqual([
      "theo@north: Enter a full email address.",
    ]);
    expect(input.getAttribute("aria-invalid")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() =>
      expect(input.getAttribute("aria-invalid")).toBe("true"),
    );
    expect(onFormSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText("“theo@north” is not valid. Fix or remove it."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove theo@north" }));
    await waitFor(() => expect(input.getAttribute("aria-invalid")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onFormSubmit).toHaveBeenCalledTimes(1);
  });

  it("puts a pressed entry back in the field to fix it", () => {
    render(
      <TagInput
        aria-label="Invite"
        validate={email}
        defaultValue={["theo@"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "theo@" }));
    const input = screen.getByLabelText("Invite");
    expect(entries()).toEqual([]);
    expect((input as HTMLInputElement).value).toBe("theo@");
    expect(document.activeElement).toBe(input);
  });

  it("selects the last entry on Backspace, then removes it", () => {
    render(<TagInput aria-label="Tags" defaultValue={["ferns", "mosses"]} />);
    const input = screen.getByLabelText("Tags");
    act(() => input.focus());
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "mosses" }),
    );
    fireEvent.keyDown(document.activeElement as Element, { key: "Backspace" });
    expect(entries()).toEqual(["ferns"]);
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole("status").textContent).toBe("Removed mosses.");
  });

  it("moves between entries with the arrow keys", () => {
    render(
      <TagInput
        aria-label="Tags"
        defaultValue={["ferns", "mosses", "lichens"]}
      />,
    );
    const input = screen.getByLabelText("Tags");
    act(() => input.focus());
    fireEvent.keyDown(input, { key: "ArrowLeft" });
    const lichens = screen.getByRole("button", { name: "lichens" });
    expect(document.activeElement).toBe(lichens);
    fireEvent.keyDown(lichens, { key: "ArrowLeft" });
    const mosses = screen.getByRole("button", { name: "mosses" });
    expect(document.activeElement).toBe(mosses);
    fireEvent.keyDown(mosses, { key: "Delete" });
    expect(entries()).toEqual(["ferns", "lichens"]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "lichens" }),
    );
    fireEvent.keyDown(document.activeElement as Element, {
      key: "ArrowRight",
    });
    expect(document.activeElement).toBe(input);
  });

  it("submits one value per entry under its name", () => {
    let sent: Array<FormDataEntryValue> = [];
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent = new FormData(event.currentTarget).getAll("tags");
        }}
      >
        <Field label="Tags">
          <TagInput name="tags" defaultValue={["ferns", "mosses"]} />
        </Field>
        <button type="submit">Save</button>
      </form>,
    );
    fireEvent.change(screen.getByLabelText("Tags"), {
      target: { value: "half typed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(sent).toEqual(["ferns", "mosses"]);
  });

  it("adds text left in the field when focus leaves it", () => {
    render(<TagInput aria-label="Tags" />);
    const input = screen.getByLabelText("Tags");
    fireEvent.change(input, { target: { value: "ferns" } });
    fireEvent.blur(input);
    expect(entries()).toEqual(["ferns"]);
  });

  it("offers no remove buttons when read-only or disabled", () => {
    render(
      <>
        <TagInput aria-label="Read-only" readOnly defaultValue={["ferns"]} />
        <Field label="Disabled" disabled>
          <TagInput defaultValue={["mosses"]} name="tags" />
        </Field>
      </>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("ferns")).toBeTruthy();
    expect(screen.getByLabelText("Disabled").hasAttribute("disabled")).toBe(
      true,
    );
    expect(
      document.querySelector<HTMLInputElement>('input[type="hidden"]')
        ?.disabled,
    ).toBe(true);
  });
});
