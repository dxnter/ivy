import * as stylex from "@stylexjs/stylex";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Accordion, AccordionItem } from "./accordion.tsx";
import { Disclosure } from "./disclosure.tsx";
import { color } from "./tokens.stylex.ts";

afterEach(cleanup);

function Example(props: {
  multiple?: boolean;
  onValueChange?: (value: Array<unknown>) => void;
}) {
  return (
    <Accordion {...props}>
      <AccordionItem value="build" title="Build">
        Compile and bundle
      </AccordionItem>
      <AccordionItem value="test" title="Test">
        Run the suite
      </AccordionItem>
      <AccordionItem value="ship" title="Ship" disabled>
        Publish the release
      </AccordionItem>
    </Accordion>
  );
}

const trigger = (name: string) => screen.getByRole("button", { name });

describe("Accordion", () => {
  it("starts closed, with a button per row", () => {
    render(<Example />);
    expect(trigger("Build").getAttribute("aria-expanded")).toBe("false");
    expect(trigger("Test").getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Compile and bundle")).toBeNull();
  });

  it("opens a row on press and reports the open rows", () => {
    const onValueChange = vi.fn();
    render(<Example onValueChange={onValueChange} />);
    fireEvent.click(trigger("Build"));
    expect(trigger("Build").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Compile and bundle")).toBeTruthy();
    expect(onValueChange).toHaveBeenLastCalledWith(
      ["build"],
      expect.anything(),
    );
  });

  it("closes the open row when another opens", () => {
    render(<Example />);
    fireEvent.click(trigger("Build"));
    fireEvent.click(trigger("Test"));
    expect(trigger("Build").getAttribute("aria-expanded")).toBe("false");
    expect(trigger("Test").getAttribute("aria-expanded")).toBe("true");
  });

  it("keeps several rows open when multiple", () => {
    render(<Example multiple />);
    fireEvent.click(trigger("Build"));
    fireEvent.click(trigger("Test"));
    expect(trigger("Build").getAttribute("aria-expanded")).toBe("true");
    expect(trigger("Test").getAttribute("aria-expanded")).toBe("true");
  });

  it("does not open a disabled row", () => {
    render(<Example />);
    fireEvent.click(trigger("Ship"));
    expect(trigger("Ship").getAttribute("aria-expanded")).toBe("false");
  });

  it("opens the rows it is given", () => {
    render(
      <Accordion defaultValue={["test"]}>
        <AccordionItem value="build" title="Build">
          Compile and bundle
        </AccordionItem>
        <AccordionItem value="test" title="Test">
          Run the suite
        </AccordionItem>
      </Accordion>,
    );
    expect(trigger("Test").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Run the suite")).toBeTruthy();
  });
});

describe("Disclosure", () => {
  it("opens in place from its summary", () => {
    const onOpenChange = vi.fn();
    const { container } = render(
      <Disclosure summary="View as table" onOpenChange={onOpenChange}>
        Rows
      </Disclosure>,
    );
    const details = container.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByText("Rows")).toBeTruthy();
  });

  it("follows its open prop when controlled", () => {
    const { container, rerender } = render(
      <Disclosure summary="User agent" open={false} framed>
        Agent
      </Disclosure>,
    );
    const details = container.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    rerender(
      <Disclosure summary="User agent" open framed>
        Agent
      </Disclosure>,
    );
    expect(details.open).toBe(true);
  });

  it("tints its summary on press as it does on hover", () => {
    const { container } = render(
      <>
        <Disclosure summary="View as table">Rows</Disclosure>
        <Disclosure summary="Readings" size="sm">
          Values
        </Disclosure>
      </>,
    );
    const [md, sm] = container.querySelectorAll("summary");
    expect(has(md, pressed.md)).toBe(true);
    expect(has(sm, pressed.sm)).toBe(true);
  });
});

// The press tint each size should carry, the color its hover gives. StyleX
// names a class for its property, condition and value, so the same
// declaration here gives the same class.
const pressed = stylex.create({
  md: { color: { default: null, ":active": color.textPrimary } },
  sm: { color: { default: null, ":active": color.textSecondary } },
});

const has = (element: Element | undefined, style: stylex.StyleXStyles) => {
  const names = stylex.props(style).className?.split(" ") ?? [];
  return (
    names.length > 0 && names.every((name) => element?.classList.contains(name))
  );
};
