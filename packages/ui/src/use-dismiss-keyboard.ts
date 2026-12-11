"use client";

import { useEffect, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";

const coarse = () =>
  typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/**
 * Puts a search field's touch keyboard away, as iOS's own search fields do,
 * so the results it covered can be read: after the keyboard's Search key, and
 * when a finger drags anywhere but the field while it has focus. Spread
 * `onFocus` and `onBlur` on the input, and call `onEnter` from its keydown
 * handler for an Enter that submits, not one that picks a suggestion.
 */
export function useDismissKeyboard(enabled: boolean) {
  const [field, setField] = useState<HTMLInputElement | null>(null);

  // While the field has focus, a drag elsewhere puts the keyboard away.
  useEffect(() => {
    if (field === null || !enabled) {
      return;
    }
    const away = (event: TouchEvent) => {
      if (event.target !== field) {
        field.blur();
      }
    };
    document.addEventListener("touchmove", away, { passive: true });
    return () => document.removeEventListener("touchmove", away);
  }, [field, enabled]);

  return {
    onFocus: (event: FocusEvent<HTMLInputElement>) =>
      setField(event.currentTarget),
    onBlur: () => setField(null),
    /**
     * The keyboard's Search key: lets the form submit first, then puts the
     * keyboard away so the results show. Only on a touch screen, where a
     * keyboard covers them. True when it handled the key.
     */
    onEnter: (event: KeyboardEvent<HTMLInputElement>): boolean => {
      if (
        event.key !== "Enter" ||
        event.nativeEvent.isComposing ||
        !enabled ||
        !coarse()
      ) {
        return false;
      }
      const input = event.currentTarget;
      setTimeout(() => input.blur(), 0);
      return true;
    },
  };
}
