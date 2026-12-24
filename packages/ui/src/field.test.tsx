import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./button.tsx";
import { Field } from "./field.tsx";
import { Input } from "./input.tsx";
import { PasswordField } from "./password-field.tsx";
import { SearchField } from "./search-field.tsx";
import { Segment, SegmentedControl } from "./segmented-control.tsx";
import { Select } from "./select.tsx";
import { SettingRow } from "./setting-row.tsx";

afterEach(cleanup);

const describedBy = (element: HTMLElement) =>
  (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .filter(Boolean);

describe("Field with Input", () => {
  it("labels the input", () => {
    render(
      <Field label="Project name">
        <Input />
      </Field>,
    );
    expect(screen.getByLabelText("Project name").tagName).toBe("INPUT");
  });

  it("describes the input with its description", () => {
    render(
      <Field label="Project name" description="Shown on reports.">
        <Input />
      </Field>,
    );
    expect(describedBy(screen.getByLabelText("Project name"))).toContain(
      "Shown on reports.",
    );
  });

  it("marks the input invalid and shows the error", () => {
    render(
      <Field label="Project name" error="Enter a name.">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Project name");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Enter a name.")).toBeTruthy();
    expect(describedBy(input)).toContain("Enter a name.");
  });

  it("shows no error when valid", () => {
    render(
      <Field label="Project name">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Project name");
    expect(input.getAttribute("aria-invalid")).toBeNull();
  });

  it("disables the input", () => {
    render(
      <Field label="Project name" disabled>
        <Input />
      </Field>,
    );
    expect(screen.getByLabelText("Project name").hasAttribute("disabled")).toBe(
      true,
    );
  });
});

describe("Input with slots", () => {
  it("keeps the label, ref and validity on the text input", () => {
    const ref = createRef<HTMLElement>();
    render(
      <Field label="Weight" error="Enter a weight.">
        <Input ref={ref} leading="≈" trailing="kg" />
      </Field>,
    );
    const input = screen.getByLabelText("Weight");
    expect(input.tagName).toBe("INPUT");
    expect(ref.current).toBe(input);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("kg")).toBeTruthy();
  });
});

describe("SearchField", () => {
  it("is a search input, labeled by its field, with a search key", () => {
    render(
      <Field label="Search projects">
        <SearchField />
      </Field>,
    );
    const input = screen.getByRole("searchbox", { name: "Search projects" });
    expect(input.getAttribute("type")).toBe("search");
    expect(input.getAttribute("enterkeyhint")).toBe("search");
  });

  it("shows a clear button only with text, and clears and refocuses", () => {
    const onValueChange = vi.fn();
    const onClear = vi.fn();
    render(
      <SearchField
        aria-label="Search"
        onValueChange={onValueChange}
        onClear={onClear}
      />,
    );
    const input = screen.getByRole("searchbox", { name: "Search" });
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    fireEvent.change(input, { target: { value: "north" } });
    expect(onValueChange).toHaveBeenLastCalledWith("north");
    const clear = screen.getByRole("button", { name: "Clear search" });
    expect(clear.getAttribute("tabindex")).toBe("-1");
    fireEvent.click(clear);
    expect((input as HTMLInputElement).value).toBe("");
    expect(onValueChange).toHaveBeenLastCalledWith("");
    expect(onClear).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(input);
  });

  it("leaves Escape to the input method while composing", () => {
    render(<SearchField aria-label="Search" defaultValue="north" />);
    const input = screen.getByRole<HTMLInputElement>("searchbox");
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    expect(input.value).toBe("north");
  });

  it("clears with Escape, then lets Escape pass on when empty", () => {
    const onKeyDown = vi.fn();
    document.addEventListener("keydown", onKeyDown);
    render(<SearchField aria-label="Search" defaultValue="north" />);
    const input = screen.getByRole<HTMLInputElement>("searchbox");
    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(false);
    expect(input.value).toBe("");
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(input, { key: "Escape" })).toBe(true);
    expect(onKeyDown).toHaveBeenCalledOnce();
    document.removeEventListener("keydown", onKeyDown);
  });

  it("follows a controlled value", () => {
    const { rerender } = render(
      <SearchField aria-label="Search" value="north" />,
    );
    const input = screen.getByRole<HTMLInputElement>("searchbox");
    expect(input.value).toBe("north");
    rerender(<SearchField aria-label="Search" value="south" />);
    expect(input.value).toBe("south");
  });

  it("puts the keyboard away when the page is dragged", () => {
    render(
      <>
        <SearchField aria-label="Search" />
        <p>Results</p>
      </>,
    );
    const input = screen.getByRole("searchbox");
    act(() => input.focus());
    expect(document.activeElement).toBe(input);
    fireEvent.touchMove(screen.getByText("Results"));
    expect(document.activeElement).not.toBe(input);
  });

  it("keeps the keyboard up when asked to", () => {
    render(
      <>
        <SearchField aria-label="Search" dismissKeyboard={false} />
        <p>Results</p>
      </>,
    );
    const input = screen.getByRole("searchbox");
    act(() => input.focus());
    fireEvent.touchMove(screen.getByText("Results"));
    expect(document.activeElement).toBe(input);
  });

  it("marks itself busy while loading", () => {
    render(<SearchField aria-label="Search" loading />);
    expect(screen.getByRole("searchbox").getAttribute("aria-busy")).toBe(
      "true",
    );
  });

  it("offers no clear button when disabled", () => {
    render(
      <Field label="Search" disabled>
        <SearchField defaultValue="north" />
      </Field>,
    );
    expect(screen.getByRole("searchbox").hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });
});

describe("SettingRow", () => {
  const days = [
    { value: "sunday", label: "Sunday" },
    { value: "monday", label: "Monday" },
  ];

  it("names and describes a Select with its label and description", () => {
    render(
      <SettingRow
        label="Week starts on"
        description="The first column of every calendar."
      >
        <Select items={days} defaultValue="monday" />
      </SettingRow>,
    );
    const select = screen.getByRole("combobox", { name: "Week starts on" });
    expect(describedBy(select)).toContain(
      "The first column of every calendar.",
    );
  });

  it("names a SegmentedControl with its label", () => {
    render(
      <SettingRow label="Density">
        <SegmentedControl label="Density" defaultValue="regular">
          <Segment value="compact">Compact</Segment>
          <Segment value="regular">Regular</Segment>
        </SegmentedControl>
      </SettingRow>,
    );
    const group = screen.getByRole("radiogroup");
    const label = screen.getByText("Density", { selector: "label" });
    expect(group.getAttribute("aria-labelledby")).toBe(label.id);
  });

  it("leaves a Button named by its own text", () => {
    render(
      <SettingRow label="API key" description="Used by the import script.">
        <Button>Rotate key</Button>
      </SettingRow>,
    );
    expect(screen.getByRole("button", { name: "Rotate key" })).toBeTruthy();
    expect(screen.getByText("API key")).toBeTruthy();
  });

  it("disables a Select with the row", () => {
    render(
      <SettingRow label="Week starts on" disabled>
        <Select items={days} defaultValue="monday" />
      </SettingRow>,
    );
    const select = screen.getByRole("combobox", { name: "Week starts on" });
    expect(select.hasAttribute("data-disabled")).toBe(true);
  });
});

describe("PasswordField", () => {
  const rules = [
    { label: "At least 12 characters", test: (v: string) => v.length >= 12 },
    { label: "One number", test: (v: string) => /\d/.test(v) },
  ];

  it("is a password input for signing in, labeled by its field", () => {
    render(
      <Field label="Password">
        <PasswordField />
      </Field>,
    );
    const input = screen.getByLabelText("Password");
    expect(input.getAttribute("type")).toBe("password");
    expect(input.getAttribute("autocomplete")).toBe("current-password");
  });

  it("asks for a new password when its purpose is new", () => {
    render(<PasswordField aria-label="New password" purpose="new" />);
    expect(
      screen.getByLabelText("New password").getAttribute("autocomplete"),
    ).toBe("new-password");
  });

  it("shows and hides the password with a pressed button", () => {
    render(<PasswordField aria-label="Password" defaultValue="fern-42" />);
    const input = screen.getByLabelText("Password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(input.getAttribute("type")).toBe("text");
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(toggle);
    expect(input.getAttribute("type")).toBe("password");
  });

  it("takes its field's error and disabled state", () => {
    render(
      <>
        <Field label="Password" error="Enter your password.">
          <PasswordField />
        </Field>
        <Field label="Old password" disabled>
          <PasswordField />
        </Field>
      </>,
    );
    const input = screen.getByLabelText("Password");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(describedBy(input)).toContain("Enter your password.");
    expect(
      screen
        .getAllByRole("button", { name: "Show password" })[1]
        ?.hasAttribute("disabled"),
    ).toBe(true);
  });

  it("ticks off its rules, and reads out changes once typing pauses", () => {
    vi.useFakeTimers();
    try {
      render(
        <Field label="New password" description="Use a phrase you remember.">
          <PasswordField purpose="new" rules={rules} />
        </Field>,
      );
      const input = screen.getByLabelText("New password");
      expect(describedBy(input)).toEqual([
        "At least 12 characters, not metOne number, not met",
        "Use a phrase you remember.",
      ]);
      const status = screen.getByRole("status");
      fireEvent.change(input, { target: { value: "fern" } });
      fireEvent.change(input, { target: { value: "fern4" } });
      expect(
        screen.getAllByRole("listitem").map((item) => item.textContent),
      ).toEqual(["At least 12 characters, not met", "One number, met"]);
      expect(status.textContent).toBe("");
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(status.textContent).toBe("One number: met.");
      fireEvent.change(input, { target: { value: "fern4-and-moss" } });
      fireEvent.change(input, { target: { value: "fern-and-moss" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(status.textContent).toBe(
        "At least 12 characters: met. One number: not met.",
      );
      fireEvent.change(input, { target: { value: "fern-and-moss-7" } });
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(status.textContent).toBe("All requirements met.");
    } finally {
      vi.useRealTimers();
    }
  });
});
