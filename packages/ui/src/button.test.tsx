import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button, IconButton } from "./button.tsx";
import { iconCheck, iconPlay } from "./icon-set.ts";

afterEach(cleanup);

describe("Button", () => {
  it("is a button named by its children", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("activates when enabled", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("takes an icon that may be undefined, as a conditional icon is", () => {
    const followed = false as boolean;
    render(<Button icon={followed ? iconCheck : undefined}>Follow</Button>);
    const button = screen.getByRole("button", { name: "Follow" });
    expect(button.querySelector("svg")).toBeNull();
  });

  it("is disabled and skipped by focus when disabled", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("stays focusable, busy and inert while loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(false);
  });
});

describe("Button as a link", () => {
  it("is a link with its address and the button's look", () => {
    render(<Button href="/reports">Open reports</Button>);
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe("/reports");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws through renderLink, as a router's link would", () => {
    // A router's link takes the click instead of letting the browser navigate.
    const onClick = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    render(
      <Button
        href="/reports"
        target="_blank"
        onClick={onClick}
        renderLink={(props) => <a data-router="" {...props} />}
      >
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.hasAttribute("data-router")).toBe(true);
    expect(link.getAttribute("target")).toBe("_blank");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("drops its address and reports disabled when disabled", () => {
    const onClick = vi.fn();
    render(
      <Button href="/reports" disabled onClick={onClick}>
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.hasAttribute("href")).toBe(false);
    expect(link.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps focus but ignores clicks while loading", () => {
    const onClick = vi.fn();
    render(
      <Button href="/reports" loading onClick={onClick}>
        Open reports
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open reports" });
    expect(link.getAttribute("href")).toBe("/reports");
    expect(link.getAttribute("aria-busy")).toBe("true");
    expect(link.getAttribute("aria-disabled")).toBe("true");
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("IconButton", () => {
  it("is a round, extra-large button named by its label", () => {
    render(<IconButton label="Play" icon={iconPlay} size="xl" round />);
    const button = screen.getByRole("button", { name: "Play" });
    expect(button.tagName).toBe("BUTTON");
  });

  it("is a link named by its label with href", () => {
    render(<IconButton label="Play" icon={iconPlay} href="/media/1" />);
    expect(
      screen.getByRole("link", { name: "Play" }).getAttribute("href"),
    ).toBe("/media/1");
  });
});
