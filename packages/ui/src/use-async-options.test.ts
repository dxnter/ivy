import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Option } from "./options.ts";
import { useAsyncOptions } from "./use-async-options.ts";

const option = (label: string): Option => ({ value: label, label });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useAsyncOptions", () => {
  it("waits for typing to pause, then loads once", async () => {
    const load = vi.fn(async (q: string) => [option(q)]);
    const { result } = renderHook(() => useAsyncOptions(load));
    act(() => result.current.search("a"));
    act(() => result.current.search("ab"));
    expect(result.current.loading).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0]?.[0]).toBe("ab");
    expect(result.current.items).toEqual([option("ab")]);
    expect(result.current.loading).toBe(false);
  });

  it("drops an answer that arrives after a newer query", async () => {
    let finishFirst: (value: Array<Option>) => void = () => {};
    const load = vi.fn((q: string) =>
      q === "slow"
        ? new Promise<Array<Option>>((resolve) => {
            finishFirst = resolve;
          })
        : Promise.resolve([option(q)]),
    );
    const { result } = renderHook(() => useAsyncOptions(load, { debounce: 0 }));
    act(() => result.current.search("slow"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => result.current.search("fast"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      finishFirst([option("slow")]);
    });
    expect(result.current.items).toEqual([option("fast")]);
  });

  it("keeps the error and stops loading when a load fails", async () => {
    const failure = new Error("down");
    const { result } = renderHook(() =>
      useAsyncOptions(() => Promise.reject(failure), { debounce: 0 }),
    );
    act(() => result.current.search("x"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.error).toBe(failure);
    expect(result.current.loading).toBe(false);
  });

  it("shows the initial items below the minimum length", async () => {
    const initialItems = [option("Recent")];
    const load = vi.fn(async () => [option("Result")]);
    const { result } = renderHook(() =>
      useAsyncOptions(load, { minLength: 2, initialItems }),
    );
    act(() => result.current.search("a"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(load).not.toHaveBeenCalled();
    expect(result.current.items).toEqual(initialItems);
  });
});

it("retries the same search without changing the query", async () => {
  const load = vi
    .fn(async (q: string) => [option(q)])
    .mockRejectedValueOnce(new Error("Offline"));
  const { result } = renderHook(() => useAsyncOptions(load));
  act(() => result.current.search("East"));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(result.current.error).toBeInstanceOf(Error);
  act(() => result.current.retry());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(result.current.error).toBeNull();
  expect(result.current.items).toEqual([option("East")]);
});

it("retains disabled choices until the new request succeeds", async () => {
  const { result } = renderHook(() =>
    useAsyncOptions(() => Promise.reject(new Error("Offline")), {
      initialItems: [option("Recent")],
    }),
  );
  act(() => result.current.search("West"));
  expect(result.current.items).toEqual([
    { ...option("Recent"), disabled: true },
  ]);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
  expect(result.current.items).toEqual([
    { ...option("Recent"), disabled: true },
  ]);
  act(() => result.current.search(""));
  expect(result.current.items).toEqual([option("Recent")]);
});
