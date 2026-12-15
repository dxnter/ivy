import { fireEvent, screen } from "@testing-library/react";

// happy-dom lays nothing out, so every element measures zero. Charts draw to
// the width a ResizeObserver reports; this one reports a fixed width at once,
// the width of a chart at a quarter of a desktop screen.

export const testWidth = 480;

class FixedResizeObserver {
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
  }
  observe(target: Element) {
    const size = { inlineSize: testWidth, blockSize: 0 };
    const entry: ResizeObserverEntry = {
      target,
      contentRect: new DOMRectReadOnly(0, 0, testWidth, 0),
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
