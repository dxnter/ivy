import { act, fireEvent, render, screen } from "@testing-library/react";
import type { RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { vi } from "vitest";

// happy-dom lays nothing out, so every element measures zero. Charts draw to
// the width a ResizeObserver reports; this one reports a fixed width at once,
// the width of a chart at a quarter of a desktop screen, unless renderAt
// asks for another.

export const testWidth = 480;
let observedWidth = testWidth;

class FixedResizeObserver {
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  observe(target: Element) {
    const size = { inlineSize: observedWidth, blockSize: 0 };
    const entry: ResizeObserverEntry = {
      target,
      contentRect: new DOMRectReadOnly(0, 0, observedWidth, 0),
      borderBoxSize: [size],
      contentBoxSize: [size],
      devicePixelContentBoxSize: [size],
    };
    this.#callback([entry], this);
  }
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = FixedResizeObserver;

/**
 * Renders an element as a server would, then hydrates that markup in the
 * document as a browser would. `html` is the server's markup, `errors`
 * every hydration mismatch React reported, and `container` the hydrated
 * page, measured.
 */
export function hydrate(element: ReactElement) {
  const html = renderToString(element);
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.append(container);
  const errors: Array<unknown> = [];
  const logged = vi
    .spyOn(console, "error")
    .mockImplementation((...args: Array<unknown>) => {
      errors.push(args);
    });
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    act(() => {
      root = hydrateRoot(container, element, {
        onRecoverableError: (error) => {
          errors.push(error);
        },
      });
    });
  } finally {
    logged.mockRestore();
  }
  return {
    html,
    container,
    errors,
    unmount: () => {
      act(() => root?.unmount());
      container.remove();
    },
  };
}

/** Renders an element in a container `width` pixels wide. */
export function renderAt(width: number, element: ReactElement): RenderResult {
  observedWidth = width;
  try {
    return render(element);
  } finally {
    observedWidth = testWidth;
  }
}

/** Server markup as a document fragment, to query. */
export function parsed(html: string): HTMLElement {
  const holder = document.createElement("div");
  holder.innerHTML = html;
  return holder;
}

/**
 * Opens a chart's "View as table" and returns its table: the rows exist only
 * while it is open.
 */
export function chartTable(): HTMLElement {
  for (const summary of document.querySelectorAll("summary")) {
    if (summary.textContent === "View as table") {
      fireEvent.click(summary);
    }
  }
  return screen.getByRole("table");
}
