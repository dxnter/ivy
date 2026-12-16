"use client";

import { Input as BaseInput } from "@base-ui/react";
import type { BaseUIEvent } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ClipboardEvent, FocusEvent, KeyboardEvent } from "react";

import { control, controlChip, controlSize } from "./control.ts";
import { useValidateField } from "./field.tsx";
import { iconCircleAlert, iconX } from "./icon-set.ts";
import { Icon } from "./icon.tsx";
import { focusFromSlot } from "./input.tsx";
import { color, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";
import { visuallyHidden } from "./visually-hidden.ts";

export interface TagInputProps {
  /** The entries, in the order they were added. */
  value?: ReadonlyArray<string>;
  defaultValue?: ReadonlyArray<string>;
  /** Called with every entry, valid or not, whenever one is added or removed. */
  onValueChange?: (value: Array<string>) => void;
  /**
   * Checks each entry. Return `true` for a valid one, or the reason it is
   * not, such as "Enter a full email address." An entry that fails stays,
   * drawn in the danger tone with its reason, and blocks the form from
   * submitting until it is fixed or removed.
   */
  validate?: (value: string) => true | string;
  /** Shown while there are no entries. */
  placeholder?: string;
  /** The most entries it takes. Text past the limit stays in the field. */
  max?: number;
  disabled?: boolean;
  /** Shows the entries without letting them change. */
  readOnly?: boolean;
  /**
   * Submits each entry with a form as its own value under this name, as a
   * multiple Combobox does: read them with `formData.getAll(name)`.
   */
  name?: string;
  /** Names the field when no `Field` label does. */
  "aria-label"?: string;
  /** Styles the box around the entries and the text. */
  xstyle?: stylex.StyleXStyles;
}

// What a pasted list may be separated by. Typing adds an entry on a comma.
const separators = /[,;\n\r]+/;

const same = (a: string, b: string) =>
  a.toLocaleLowerCase() === b.toLocaleLowerCase();

interface Added {
  list: Array<string>;
  added: Array<string>;
  duplicates: Array<string>;
  /** Entries past `max`, which go back into the field. */
  left: Array<string>;
}

/** Adds entries to a list, skipping blanks and duplicates, up to `max`. */
function addEntries(
  list: ReadonlyArray<string>,
  entries: ReadonlyArray<string>,
  max?: number,
): Added {
  const result: Added = {
    list: [...list],
    added: [],
    duplicates: [],
    left: [],
  };
  for (const raw of entries) {
    const entry = raw.trim();
    if (entry === "") {
      continue;
    }
    if (result.list.some((existing) => same(existing, entry))) {
      result.duplicates.push(entry);
    } else if (max !== undefined && result.list.length >= max) {
      result.left.push(entry);
    } else {
      result.list.push(entry);
      result.added.push(entry);
    }
  }
  return result;
}

type FocusTarget =
  | { kind: "input"; caret?: "end" }
  | { kind: "entry"; index: number };

/**
 * Free text entered as separate values, such as email addresses or tags:
 * Enter or a comma adds what was typed as an entry, and a pasted list splits
 * on commas, semicolons and new lines. An entry already in the list, in any
 * case, is not added twice. For values chosen from a list, use a multiple
 * `Combobox`. Put it inside a `Field` for its label.
 */
export function TagInput({
  value,
  defaultValue = [],
  onValueChange,
  validate,
  placeholder,
  max,
  disabled = false,
  readOnly = false,
  name,
  "aria-label": ariaLabel,
  xstyle,
}: TagInputProps) {
  const [entries, setEntries] = useControlled(value, defaultValue);
  const [draft, setDraft] = useState("");
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const tokens = useRef(new Map<number, HTMLButtonElement>());
  const pendingFocus = useRef<FocusTarget | null>(null);
  const validateField = useValidateField();
  const id = useId();
  const problemsId = `${id}-problems`;

  const problemOf = (entry: string) => {
    const result = validate?.(entry) ?? true;
    return result === true ? null : result || "Not valid.";
  };
  const problems = entries.map(problemOf);
  const invalidCount = problems.filter((problem) => problem !== null).length;
  const firstInvalid = entries[problems.findIndex((p) => p !== null)];
  const validity =
    invalidCount === 0
      ? ""
      : invalidCount === 1
        ? `“${firstInvalid}” is not valid. Fix or remove it.`
        : `${invalidCount} entries are not valid. Fix or remove them.`;

  // An entry that is not valid holds the form back, as a failed constraint
  // would. Once the field has shown an error, it is checked again as entries
  // change, so fixing the last one clears it.
  useLayoutEffect(() => {
    const element = input.current;
    if (element === null) {
      return;
    }
    element.setCustomValidity(validity);
    if (element.hasAttribute("data-invalid")) {
      validateField();
    }
  }, [validity, validateField]);

  // Moves focus once the entries it depends on have rendered.
  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (target === null) {
      return;
    }
    pendingFocus.current = null;
    if (target.kind === "entry") {
      tokens.current.get(target.index)?.focus();
      return;
    }
    const element = input.current;
    element?.focus();
    if (element && target.caret === "end") {
      element.setSelectionRange(element.value.length, element.value.length);
    }
  });

  const change = (next: Array<string>) => {
    setEntries(next);
    onValueChange?.(next);
  };

  const announceAdded = (result: Added) => {
    const parts: Array<string> = [];
    const [only] = result.added;
    if (result.added.length === 1 && only !== undefined) {
      const problem = problemOf(only);
      parts.push(
        problem === null
          ? `Added ${only}.`
          : `Added ${only}. Not valid: ${problem}`,
      );
    } else if (result.added.length > 1) {
      const bad = result.added.filter((entry) => problemOf(entry) !== null);
      parts.push(
        bad.length === 0
          ? `Added ${result.added.length}.`
          : `Added ${result.added.length}, ${bad.length} not valid.`,
      );
    }
    const [duplicate] = result.duplicates;
    if (result.duplicates.length === 1 && duplicate !== undefined) {
      parts.push(`${duplicate} is already added.`);
    } else if (result.duplicates.length > 1) {
      parts.push(`${result.duplicates.length} were already added.`);
    }
    if (result.left.length > 0 && max !== undefined) {
      parts.push(`You can add up to ${max}.`);
    }
    setMessage(parts.join(" "));
  };

  // Adds entries, and leaves in the field what is past the limit followed
  // by `rest`, the text after the last separator.
  const add = (list: ReadonlyArray<string>, rest = "") => {
    const result = addEntries(entries, list, max);
    if (result.added.length > 0) {
      change(result.list);
    }
    setDraft([...result.left, rest.trimStart()].filter(Boolean).join(", "));
    announceAdded(result);
    return result;
  };

  const remove = (index: number, focus: FocusTarget) => {
    const entry = entries[index];
    if (entry === undefined) {
      return;
    }
    pendingFocus.current = focus;
    change(entries.filter((_, at) => at !== index));
    setMessage(`Removed ${entry}.`);
  };

  // Puts an entry back in the field to be fixed, after adding any text
  // already there.
  const edit = (index: number) => {
    const entry = entries[index];
    if (entry === undefined) {
      return;
    }
    let list = entries.filter((_, at) => at !== index);
    if (draft.trim() !== "") {
      const result = addEntries(list, draft.split(separators), max);
      if (result.left.length > 0) {
        return;
      }
      list = result.list;
    }
    change(list);
    setDraft(entry);
    pendingFocus.current = { kind: "input", caret: "end" };
    setMessage(`Editing ${entry}.`);
  };

  const onType = (next: string) => {
    if (!next.includes(",")) {
      setDraft(next);
      return;
    }
    const parts = next.split(",");
    add(parts.slice(0, -1), parts.at(-1) ?? "");
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (!separators.test(pasted)) {
      return;
    }
    event.preventDefault();
    const element = event.currentTarget;
    const start = element.selectionStart ?? draft.length;
    const end = element.selectionEnd ?? draft.length;
    add((draft.slice(0, start) + pasted + draft.slice(end)).split(separators));
  };

  const onInputKeyDown = (
    event: BaseUIEvent<KeyboardEvent<HTMLInputElement>>,
  ) => {
    if (event.nativeEvent.isComposing || disabled || readOnly) {
      return;
    }
    const element = event.currentTarget;
    const atStart = element.selectionStart === 0 && element.selectionEnd === 0;
    if (event.key === "Enter" && draft.trim() !== "") {
      // Enter adds the entry; on an empty field it submits the form. Adding
      // is not a commit, so the field is not validated yet.
      event.preventDefault();
      event.preventBaseUIHandler();
      add(draft.split(separators));
      return;
    }
    if (
      entries.length > 0 &&
      ((event.key === "Backspace" && draft === "") ||
        (event.key === "ArrowLeft" && atStart))
    ) {
      event.preventDefault();
      tokens.current.get(entries.length - 1)?.focus();
    }
  };

  // Text left in the field becomes an entry when focus leaves the field,
  // so it is not lost when the form is sent.
  const onInputBlur = (event: FocusEvent<HTMLInputElement>) => {
    const next = event.relatedTarget;
    const group = event.currentTarget.closest("[data-tag-input]");
    if (next instanceof Node && group?.contains(next)) {
      return;
    }
    if (draft.trim() !== "" && !readOnly) {
      add(draft.split(separators));
    }
  };

  const onEntryKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const last = index === entries.length - 1;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      tokens.current.get(Math.max(0, index - 1))?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (last) {
        input.current?.focus();
      } else {
        tokens.current.get(index + 1)?.focus();
      }
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      // Focus stays on the entry that takes this one's place, or returns to
      // the field after the last.
      remove(index, last ? { kind: "input" } : { kind: "entry", index });
    }
  };

  const describe =
    entries.length === 0
      ? undefined
      : [
          `${entries.length} added.`,
          invalidCount > 0 ? `${invalidCount} not valid.` : "",
          readOnly || disabled
            ? ""
            : "From the start of the field, press Left Arrow to move through them.",
        ]
          .filter(Boolean)
          .join(" ");

  return (
    <BaseInput
      ref={input}
      value={draft}
      onValueChange={(next) => onType(next)}
      disabled={disabled}
      readOnly={readOnly}
      autoComplete="off"
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      {...(describe === undefined ? {} : { "aria-description": describe })}
      {...(invalidCount > 0 ? { "aria-describedby": problemsId } : {})}
      {...(entries.length === 0 && placeholder !== undefined
        ? { placeholder }
        : {})}
      onKeyDown={onInputKeyDown}
      onPaste={onPaste}
      onBlur={onInputBlur}
      render={(inputProps, state) => {
        const editable = !state.disabled && !readOnly;
        return (
          <div {...stylex.props(s.root)}>
            <div
              data-tag-input=""
              onPointerDown={state.disabled ? undefined : focusFromSlot}
              {...stylex.props(
                control.box,
                controlSize.md,
                controlChip.box,
                s.group,
                readOnly && control.readOnly,
                state.valid === false && control.invalid,
                state.disabled && control.disabled,
                control.ringWithin,
                xstyle,
              )}
            >
              <div {...stylex.props(controlChip.list)}>
                {entries.map((entry, index) => {
                  const problem = problems[index] ?? null;
                  return (
                    <span
                      key={entry}
                      {...stylex.props(
                        controlChip.chip,
                        !editable && s.chipStatic,
                        problem !== null && s.chipInvalid,
                        state.disabled && s.chipDisabled,
                      )}
                    >
                      {problem !== null && (
                        <span {...stylex.props(controlChip.icon)}>
                          <Icon icon={iconCircleAlert} size="sm" />
                        </span>
                      )}
                      {editable ? (
                        <button
                          ref={(node) => {
                            if (node === null) {
                              tokens.current.delete(index);
                            } else {
                              tokens.current.set(index, node);
                            }
                          }}
                          type="button"
                          tabIndex={-1}
                          {...(problem === null
                            ? {}
                            : { "aria-describedby": `${problemsId}-${index}` })}
                          // Keeps focus in the field until the press lands.
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => edit(index)}
                          onKeyDown={(event) => onEntryKeyDown(event, index)}
                          {...stylex.props(s.entry, controlChip.label)}
                        >
                          {entry}
                        </button>
                      ) : (
                        <span {...stylex.props(controlChip.label)}>
                          {entry}
                        </span>
                      )}
                      {editable && (
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label={`Remove ${entry}`}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => remove(index, { kind: "input" })}
                          {...stylex.props(controlChip.remove)}
                        >
                          <Icon icon={iconX} size="xs" />
                        </button>
                      )}
                    </span>
                  );
                })}
                <input
                  {...inputProps}
                  // The entries are the value; a Field's name would send
                  // the half-typed text with them.
                  name={undefined}
                  {...stylex.props(control.bareInput, controlChip.input)}
                />
              </div>
              {name !== undefined &&
                entries.map((entry) => (
                  <input
                    key={entry}
                    type="hidden"
                    name={name}
                    value={entry}
                    disabled={state.disabled}
                  />
                ))}
            </div>
            {invalidCount > 0 && (
              <div id={problemsId} {...stylex.props(s.problems)}>
                {entries.map((entry, index) => {
                  const problem = problems[index];
                  return problem == null ? null : (
                    <span
                      key={entry}
                      id={`${problemsId}-${index}`}
                      {...stylex.props(s.problem)}
                    >
                      {entry}: {problem}
                    </span>
                  );
                })}
              </div>
            )}
            {max !== undefined &&
              entries.length >= max &&
              draft.trim() !== "" && (
                <span {...stylex.props(s.limit)}>You can add up to {max}.</span>
              )}
            <span role="status" {...stylex.props(visuallyHidden.text)}>
              {message}
            </span>
          </div>
        );
      }}
    />
  );
}

const s = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  group: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    paddingInlineEnd: 4,
    cursor: "text",
  },
  // The entry is a button only to be focused and pressed; it draws nothing
  // of its own, and the chip around it shows its focus.
  entry: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    fontSize: "inherit",
    lineHeight: "inherit",
    outlineStyle: "none",
    cursor: "pointer",
    touchAction: "manipulation",
    WebkitTapHighlightColor: "transparent",
  },
  chipStatic: { paddingInlineEnd: 8 },
  chipInvalid: {
    backgroundColor: color.dangerSubtle,
    color: color.dangerText,
    outlineStyle: { default: "none", ":focus-within": "solid" },
    outlineWidth: 1,
    outlineColor: color.dangerSolid,
    outlineOffset: -1,
  },
  chipDisabled: { color: color.textDisabled },
  problems: { display: "flex", flexDirection: "column", gap: 2 },
  problem: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
    overflowWrap: "anywhere",
  },
  limit: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
