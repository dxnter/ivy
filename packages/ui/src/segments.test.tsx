import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DurationField,
  formatDuration,
  parseDuration,
} from "./duration-field.tsx";
import { Field } from "./field.tsx";
import { TimeField } from "./time-field.tsx";

afterEach(cleanup);

const segment = (name: string) =>
  screen.getByRole<HTMLInputElement>("spinbutton", { name });

const typeInto = (element: HTMLElement, keys: string) => {
  for (const key of keys) {
    fireEvent.keyDown(document.activeElement ?? element, { key });
  }
};

const start = (name: string) => {
  const element = segment(name);
  element.focus();
  return element;
};

describe("time and duration form submission", () => {
  it.each(["enabled", "read-only", "disabled", "disabled by Field"])(
    "submits the expected values when %s",
    (state) => {
      const props = {
        disabled: state === "disabled",
        readOnly: state === "read-only",
      };
      render(
        <form aria-label="Schedule">
          <Field label="Start" disabled={state === "disabled by Field"}>
            <TimeField name="start" defaultValue="07:05" {...props} />
          </Field>
          <Field
            label="Length"
            name="length"
            disabled={state === "disabled by Field"}
          >
            <DurationField defaultValue="PT1H30M" {...props} />
          </Field>
        </form>,
      );
      const form = screen.getByRole<HTMLFormElement>("form");
      expect(Object.fromEntries(new FormData(form))).toEqual(
        state === "enabled" || state === "read-only"
          ? { start: "07:05", length: "PT1H30M" }
          : {},
      );
    },
  );
});

describe("TimeField", () => {
  it("is a group named by its field, with a spin button per segment", () => {
    render(
      <Field label="Start time">
        <TimeField hourCycle={12} locale="en-US" defaultValue="16:30" />
      </Field>,
    );
    const group = screen.getByRole("group", { name: "Start time" });
    expect(group).toBeTruthy();
    expect(segment("Hours").value).toBe("04");
    expect(segment("Minutes").value).toBe("30");
    expect(segment("AM/PM").value).toBe("PM");
    expect(segment("Minutes").getAttribute("aria-valuenow")).toBe("30");
    expect(segment("AM/PM").getAttribute("aria-valuetext")).toBe("PM");
  });

  it("fills 4:30 from 4, 3, 0, moving on by itself", () => {
    const change = vi.fn();
    render(
      <TimeField aria-label="Start" hourCycle={24} onValueChange={change} />,
    );
    typeInto(start("Hours"), "430");
    expect(segment("Hours").value).toBe("04");
    expect(segment("Minutes").value).toBe("30");
    expect(change).toHaveBeenLastCalledWith("04:30");
    expect(document.activeElement).toBe(segment("Minutes"));
  });

  it("waits for a second digit only when one could fit", () => {
    render(<TimeField aria-label="Start" hourCycle={24} />);
    typeInto(start("Hours"), "1");
    expect(document.activeElement).toBe(segment("Hours"));
    typeInto(segment("Hours"), "7");
    expect(segment("Hours").value).toBe("17");
    expect(document.activeElement).toBe(segment("Minutes"));
  });

  it("is null until every segment of a 12-hour time is set", () => {
    const change = vi.fn();
    render(
      <TimeField
        aria-label="Start"
        hourCycle={12}
        locale="en-US"
        onValueChange={change}
      />,
    );
    typeInto(start("Hours"), "915");
    expect(change).not.toHaveBeenCalled();
    typeInto(segment("AM/PM"), "p");
    expect(change).toHaveBeenLastCalledWith("21:15");
    typeInto(segment("AM/PM"), "a");
    expect(change).toHaveBeenLastCalledWith("09:15");
  });

  it("steps minutes by step and hours through the day", () => {
    const change = vi.fn();
    render(
      <TimeField
        aria-label="Start"
        hourCycle={12}
        locale="en-US"
        step={15}
        defaultValue="11:20"
        onValueChange={change}
      />,
    );
    fireEvent.keyDown(start("Minutes"), { key: "ArrowUp" });
    expect(change).toHaveBeenLastCalledWith("11:30");
    fireEvent.keyDown(segment("Minutes"), { key: "ArrowDown" });
    expect(change).toHaveBeenLastCalledWith("11:15");
    fireEvent.keyDown(start("Hours"), { key: "ArrowUp" });
    expect(change).toHaveBeenLastCalledWith("12:15");
    expect(segment("AM/PM").value).toBe("PM");
  });

  it("clears a segment with Backspace and moves with the arrows", () => {
    const change = vi.fn();
    render(
      <TimeField
        aria-label="Start"
        hourCycle={24}
        defaultValue="08:45"
        onValueChange={change}
      />,
    );
    fireEvent.keyDown(start("Minutes"), { key: "Backspace" });
    expect(segment("Minutes").value).toBe("");
    expect(segment("Minutes").getAttribute("aria-valuetext")).toBe("Empty");
    expect(change).toHaveBeenLastCalledWith(null);
    fireEvent.keyDown(segment("Minutes"), { key: "Backspace" });
    expect(document.activeElement).toBe(segment("Hours"));
    fireEvent.keyDown(segment("Hours"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(segment("Minutes"));
  });

  it("takes a phone keyboard's input through change", () => {
    render(<TimeField aria-label="Start" hourCycle={24} />);
    const hours = start("Hours");
    fireEvent.change(hours, { target: { value: "7" } });
    expect(segment("Hours").value).toBe("07");
    expect(document.activeElement).toBe(segment("Minutes"));
  });

  it("marks a time outside min and max invalid", () => {
    render(
      <TimeField
        aria-label="Start"
        hourCycle={24}
        min="09:00"
        max="17:00"
        defaultValue="18:00"
      />,
    );
    expect(segment("Hours").getAttribute("aria-invalid")).toBe("true");
  });

  it("submits HH:MM under its name", () => {
    const { container } = render(
      <TimeField
        aria-label="Start"
        hourCycle={12}
        name="start"
        defaultValue="07:05"
      />,
    );
    const hidden = container.querySelector<HTMLInputElement>(
      'input[name="start"]',
    );
    expect(hidden?.value).toBe("07:05");
  });

  it("is inert when read-only and out of reach when disabled", () => {
    const change = vi.fn();
    render(
      <>
        <TimeField
          aria-label="Read"
          hourCycle={24}
          defaultValue="10:00"
          readOnly
          onValueChange={change}
        />
        <Field label="Off" disabled>
          <TimeField hourCycle={24} defaultValue="10:00" />
        </Field>
      </>,
    );
    const [readHours, offHours] = screen.getAllByRole<HTMLInputElement>(
      "spinbutton",
      { name: "Hours" },
    );
    readHours?.focus();
    fireEvent.keyDown(readHours as HTMLElement, { key: "ArrowUp" });
    typeInto(readHours as HTMLElement, "3");
    expect(change).not.toHaveBeenCalled();
    expect(offHours?.disabled).toBe(true);
  });

  it("keeps half-typed segments when its owner passes null back", () => {
    function Owner() {
      const [value, setValue] = useState<string | null>("10:00");
      return (
        <>
          <TimeField
            aria-label="Start"
            hourCycle={24}
            value={value}
            onValueChange={setValue}
          />
          <output>{value ?? "none"}</output>
          <button type="button" onClick={() => setValue("06:00")}>
            Reset
          </button>
        </>
      );
    }
    render(<Owner />);
    fireEvent.keyDown(start("Minutes"), { key: "Backspace" });
    expect(screen.getByText("none")).toBeTruthy();
    expect(segment("Hours").value).toBe("10");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(segment("Hours").value).toBe("06");
    expect(segment("Minutes").value).toBe("00");
  });

  it("shows the field's error as invalid", () => {
    render(
      <Field label="Start" error="Choose a time after 9:00.">
        <TimeField hourCycle={24} defaultValue="08:00" />
      </Field>,
    );
    expect(segment("Hours").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("DurationField", () => {
  it("shows each segment with its unit and reads it in full", () => {
    render(
      <Field label="Length">
        <DurationField locale="en-US" defaultValue="PT1H30M" />
      </Field>,
    );
    expect(screen.getByRole("group", { name: "Length" }).textContent).toContain(
      "hr",
    );
    expect(segment("Hours").value).toBe("1");
    expect(segment("Minutes").value).toBe("30");
    expect(segment("Minutes").getAttribute("aria-valuetext")).toBe(
      "30 minutes",
    );
  });

  it("normalizes its value and treats empty segments as zero", () => {
    const change = vi.fn();
    render(
      <DurationField
        aria-label="Length"
        locale="en-US"
        defaultValue="PT90M"
        onValueChange={change}
      />,
    );
    expect(segment("Hours").value).toBe("1");
    expect(segment("Minutes").value).toBe("30");
    fireEvent.keyDown(start("Hours"), { key: "Backspace" });
    expect(change).toHaveBeenLastCalledWith("PT30M");
    fireEvent.keyDown(start("Minutes"), { key: "Backspace" });
    expect(change).toHaveBeenLastCalledWith(null);
    typeInto(segment("Minutes"), "0");
    typeInto(segment("Minutes"), "0");
    expect(change).toHaveBeenLastCalledWith("PT0S");
  });

  it("rolls 59 minutes and one more into the next hour, and back", () => {
    const change = vi.fn();
    render(
      <DurationField
        aria-label="Length"
        units={["h", "m", "s"]}
        defaultValue="PT59M59S"
        onValueChange={change}
      />,
    );
    fireEvent.keyDown(start("Seconds"), { key: "ArrowUp" });
    expect(change).toHaveBeenLastCalledWith("PT1H");
    expect(segment("Hours").value).toBe("1");
    fireEvent.keyDown(segment("Seconds"), { key: "ArrowDown" });
    expect(change).toHaveBeenLastCalledWith("PT59M59S");
  });

  it("never goes below zero", () => {
    const change = vi.fn();
    render(
      <DurationField
        aria-label="Length"
        defaultValue="PT0S"
        onValueChange={change}
      />,
    );
    fireEvent.keyDown(start("Minutes"), { key: "ArrowDown" });
    expect(segment("Minutes").value).toBe("0");
    expect(change).not.toHaveBeenCalled();
  });

  it("types digits and moves on at a unit letter or two digits", () => {
    const change = vi.fn();
    render(<DurationField aria-label="Length" onValueChange={change} />);
    typeInto(start("Hours"), "2h45");
    expect(change).toHaveBeenLastCalledWith("PT2H45M");
    expect(document.activeElement).toBe(segment("Minutes"));
  });
});

describe("parseDuration and formatDuration", () => {
  it("read and write ISO 8601 durations in seconds", () => {
    expect(parseDuration("PT1H30M")).toBe(5400);
    expect(parseDuration("P1DT2H")).toBe(93_600);
    expect(parseDuration("PT0S")).toBe(0);
    expect(parseDuration("PT1.5S")).toBe(1);
    expect(parseDuration("P1M")).toBeNull();
    expect(parseDuration("PT")).toBeNull();
    expect(parseDuration("P")).toBeNull();
    expect(parseDuration("90 minutes")).toBeNull();
    expect(formatDuration(5400)).toBe("PT1H30M");
    expect(formatDuration(3661)).toBe("PT1H1M1S");
    expect(formatDuration(0)).toBe("PT0S");
    expect(formatDuration(-5)).toBe("PT0S");
  });
});
