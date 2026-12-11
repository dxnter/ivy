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
    this.#callback(
      [
        {
          target,
          contentRect: { width: testWidth, height: 0 } as DOMRectReadOnly,
        } as ResizeObserverEntry,
      ],
      this as unknown as ResizeObserver,
    );
  }
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = FixedResizeObserver;
