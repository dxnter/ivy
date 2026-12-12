"use client";

import { Input as BaseInput } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import { cloneElement, useEffect, useRef } from "react";
import type {
  ChangeEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  Ref,
} from "react";

import { control, controlButton, controlSize } from "./control.ts";
import type { ControlSize } from "./control.ts";
import {
  checkFiles,
  formatFileSize,
  setInputFiles,
  useFileDialog,
} from "./files.ts";
import type { FileDialogOptions, FileRejection, FileRules } from "./files.ts";
import { iconX } from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, size as sizes, text } from "./tokens.stylex.ts";
import { useControlled } from "./use-controlled.ts";

type RuleProps = Pick<
  FileRules,
  "accept" | "maxSize" | "minSize" | "maxFiles" | "validate" | "messages"
>;

function rulesOf(props: RuleProps): FileRules {
  return {
    accept: props.accept,
    maxSize: props.maxSize,
    minSize: props.minSize,
    maxFiles: props.maxFiles,
    validate: props.validate,
    messages: props.messages,
  };
}

export interface FileTriggerProps
  extends RuleProps, Omit<FileDialogOptions, "onSelect" | "accept"> {
  /**
   * The files chosen that meet the rules, and the ones that did not with
   * a sentence each saying why. Not called when the dialog is canceled.
   */
  onSelect: (accepted: Array<File>, rejected: Array<FileRejection>) => void;
  /** The control that opens the dialog, such as a Button. */
  children: ReactElement<{
    onClick?: ((event: MouseEvent<HTMLElement>) => void) | undefined;
  }>;
}

/**
 * Opens the browser's file dialog from any control, such as a Button or a
 * menu item, and hands back the files that meet the rules. The control
 * keeps its own look, name and focus.
 */
export function FileTrigger({
  onSelect,
  children,
  accept,
  maxSize,
  minSize,
  maxFiles,
  validate,
  messages,
  ...dialog
}: FileTriggerProps) {
  const rules = rulesOf({
    accept,
    maxSize,
    minSize,
    maxFiles,
    validate,
    messages,
  });
  const { open, input } = useFileDialog({
    ...dialog,
    accept,
    onSelect: (files) => {
      const { accepted, rejected } = checkFiles(files, rules);
      onSelect(accepted, rejected);
    },
  });
  const own = children.props.onClick;
  return (
    <>
      {cloneElement(children, {
        onClick: (event: MouseEvent<HTMLElement>) => {
          own?.(event);
          if (!event.defaultPrevented) {
            open();
          }
        },
      })}
      {input}
    </>
  );
}

export interface FileInputProps extends RuleProps {
  /** The files chosen, to control them. */
  value?: ReadonlyArray<File>;
  /** The files chosen at first. */
  defaultValue?: ReadonlyArray<File>;
  /** Called with the files that meet the rules, or none once cleared. */
  onValueChange?: (files: Array<File>) => void;
  /**
   * Called with the files turned away, each with a sentence saying why.
   * Show the first in the Field's `error`.
   */
  onReject?: (rejected: Array<FileRejection>) => void;
  /** Lets the person choose more than one file. A new choice replaces the old. */
  multiple?: boolean;
  /** Chooses a folder and takes every file in it. */
  directory?: boolean;
  /** On a phone, opens the camera: `environment` the back one, `user` the front. */
  capture?: "user" | "environment";
  /** Identifies the files when their form is submitted. */
  name?: string;
  /** The id of a form elsewhere on the page that the files belong to. */
  form?: string;
  required?: boolean;
  disabled?: boolean;
  /**
   * Matches Button's sizes, so controls in a row line up.
   * @default "md"
   */
  size?: ControlSize;
  /** Shown before anything is chosen. Defaults to "No file chosen" or "No files chosen". */
  placeholder?: ReactNode;
  /** The words on the button inside. Defaults to "Choose file" or "Choose files". */
  buttonLabel?: ReactNode;
  /** An icon on the button inside, such as `iconPaperclip`. */
  icon?: IconSlot;
  /**
   * Shows a button that clears the choice.
   * @default true
   */
  clearable?: boolean;
  /** Names the clear button. Defaults to "Remove file" or "Remove files". */
  clearLabel?: string;
  /** How sizes are written. Defaults to the browser's language. */
  locale?: string;
  id?: string;
  /** Names the input when no Field label does. */
  "aria-label"?: string;
  "aria-describedby"?: string;
  ref?: Ref<HTMLInputElement>;
  /** Styles the box. */
  xstyle?: stylex.StyleXStyles;
}

/**
 * A form control for choosing files: a box the height of an Input, with a
 * button inside and the name of what was chosen. The browser's own file
 * input lies over it, so pressing anywhere opens the dialog, the Field's
 * label names it, `required` holds a form back, and a form submits the
 * files with no code of yours. Files that break the rules never reach it.
 */
export function FileInput({
  value,
  defaultValue,
  onValueChange,
  onReject,
  multiple = false,
  directory = false,
  capture,
  name,
  form,
  required = false,
  disabled = false,
  size = "md",
  placeholder,
  buttonLabel,
  icon,
  clearable = true,
  clearLabel,
  locale,
  id,
  "aria-label": ariaLabel,
  "aria-describedby": describedBy,
  ref,
  xstyle,
  accept,
  maxSize,
  minSize,
  maxFiles,
  validate,
  messages,
}: FileInputProps) {
  const rules = rulesOf({
    accept,
    maxSize,
    minSize,
    maxFiles,
    validate,
    messages,
  });
  const [files, setFiles] = useControlled<ReadonlyArray<File>>(
    value,
    defaultValue ?? [],
  );
  const input = useRef<HTMLInputElement | null>(null);

  // The input holds exactly the files shown, so a form submits them.
  useEffect(() => {
    setInputFiles(input.current, files);
  }, [files]);

  const several = multiple || directory;
  const chosen = files.length;
  const first = files[0];
  const total = files.reduce((sum, file) => sum + file.size, 0);

  const change = (
    event: ChangeEvent<HTMLInputElement>,
    baseChange?: (event: ChangeEvent<HTMLInputElement>) => void,
  ) => {
    const picked = Array.from(event.currentTarget.files ?? []);
    const { accepted, rejected } = checkFiles(picked, rules);
    // A file that breaks the rules leaves the input before the form, or
    // its validation, sees it.
    if (rejected.length > 0) {
      setInputFiles(event.currentTarget, accepted);
    }
    if (rejected.length > 0) {
      onReject?.(rejected);
    }
    if (accepted.length > 0 || rejected.length === 0) {
      setFiles(accepted);
      onValueChange?.(accepted);
    }
    baseChange?.(event);
  };

  const clear = () => {
    const node = input.current;
    if (node === null) {
      return;
    }
    node.value = "";
    // Through the input's own change, so the Field validates the empty
    // input as it would one the person emptied.
    node.dispatchEvent(new Event("change", { bubbles: true }));
    node.focus();
  };

  const box = (state: BaseInput.State) =>
    stylex.props(
      control.box,
      controlSize[size],
      s.box,
      pads[size],
      state.valid === false && control.invalid,
      state.disabled && control.disabled,
      control.ringWithin,
      stylex.defaultMarker(),
      xstyle,
    );

  return (
    <BaseInput
      {...(id === undefined ? {} : { id })}
      {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
      {...(describedBy === undefined
        ? {}
        : { "aria-describedby": describedBy })}
      {...(name === undefined ? {} : { name })}
      disabled={disabled}
      render={(inputProps, state) => {
        const baseChange = inputProps.onChange as
          | ((event: ChangeEvent<HTMLInputElement>) => void)
          | undefined;
        const baseRef = inputProps.ref;
        return (
          <div {...box(state)}>
            <span
              aria-hidden="true"
              {...stylex.props(
                s.button,
                buttons[size],
                state.disabled && s.buttonDisabled,
              )}
            >
              {icon !== undefined &&
                renderIcon(icon, size === "sm" ? "sm" : "md")}
              {buttonLabel ?? (several ? "Choose files" : "Choose file")}
            </span>
            <span
              aria-hidden="true"
              {...stylex.props(s.text, state.disabled && s.textDisabled)}
            >
              {first === undefined ? (
                <span {...stylex.props(s.placeholder)}>
                  {placeholder ??
                    (several ? "No files chosen" : "No file chosen")}
                </span>
              ) : (
                <>
                  <span {...stylex.props(s.name)}>{first.name}</span>
                  {chosen > 1 && (
                    <span {...stylex.props(s.more)}>and {chosen - 1} more</span>
                  )}
                  <span {...stylex.props(s.size)}>
                    {formatFileSize(total, locale)}
                  </span>
                </>
              )}
            </span>
            <input
              {...inputProps}
              ref={(node) => {
                input.current = node;
                assignRef(baseRef, node);
                assignRef(ref, node);
              }}
              type="file"
              multiple={several}
              required={required}
              {...(form === undefined ? {} : { form })}
              {...(accept === undefined
                ? {}
                : {
                    accept:
                      typeof accept === "string" ? accept : accept.join(","),
                  })}
              {...(capture === undefined ? {} : { capture })}
              {...(directory ? { webkitdirectory: "", directory: "" } : {})}
              onChange={(event) => change(event, baseChange)}
              {...stylex.props(s.native, state.disabled && s.nativeDisabled)}
            />
            {clearable && chosen > 0 && !state.disabled && (
              <button
                type="button"
                aria-label={
                  clearLabel ?? (chosen > 1 ? "Remove files" : "Remove file")
                }
                onClick={clear}
                {...stylex.props(
                  controlButton.base,
                  size === "sm" && controlButton.sm,
                  s.clear,
                )}
              >
                {renderIcon(iconX, "sm")}
              </button>
            )}
          </div>
        );
      }}
    />
  );
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (typeof target === "function") {
    target(node);
  } else if (target != null) {
    target.current = node;
  }
}

const s = stylex.create({
  box: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: 8,
    cursor: "pointer",
  },
  // The browser's input covers the box, unseen, so a press anywhere on it
  // opens the dialog and a label's press reaches it.
  native: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    margin: 0,
    padding: 0,
    opacity: 0,
    cursor: "pointer",
    fontSize: 0,
    "::file-selector-button": { cursor: "pointer" },
  },
  nativeDisabled: {
    cursor: "not-allowed",
    "::file-selector-button": { cursor: "not-allowed" },
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
    boxSizing: "border-box",
    borderRadius: `calc(${radius.control} - 2px)`,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: {
      default: color.surfaceRaised,
      [stylex.when.ancestor(":hover")]: {
        default: null,
        [media.hover]: color.surfaceHover,
      },
    },
    color: color.textPrimary,
    fontWeight: 500,
    whiteSpace: "nowrap",
    transitionProperty: "background-color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  buttonDisabled: {
    backgroundColor: "transparent",
    borderColor: color.strokeSubtle,
    color: color.textMuted,
  },
  text: {
    display: "flex",
    alignItems: "baseline",
    gap: 6,
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    whiteSpace: "nowrap",
  },
  textDisabled: { color: color.textMuted },
  placeholder: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    color: color.textMuted,
  },
  name: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" },
  more: { flexShrink: 0, color: color.textSecondary },
  size: {
    flexShrink: 0,
    marginInlineStart: "auto",
    paddingInlineStart: 4,
    fontSize: text.smallSize,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  // Above the input, so it takes its own presses.
  clear: { zIndex: 1, marginInlineStart: -2 },
});

// The button inside sits 3px in from the box's edge on every size.
const pads = stylex.create({
  sm: { paddingInlineStart: 3, paddingInlineEnd: 6 },
  md: { paddingInlineStart: 3, paddingInlineEnd: 8 },
  lg: { paddingInlineStart: 4, paddingInlineEnd: 10 },
});

const buttons = stylex.create({
  sm: {
    height: `calc(${sizes.controlSm} - 8px)`,
    paddingInline: 8,
    fontSize: text.captionSize,
  },
  md: {
    height: `calc(${sizes.controlMd} - 8px)`,
    paddingInline: 10,
    fontSize: text.smallSize,
  },
  lg: {
    height: `calc(${sizes.controlLg} - 10px)`,
    paddingInline: 12,
    fontSize: text.smallSize,
  },
});
