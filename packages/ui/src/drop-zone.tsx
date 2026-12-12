"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type {
  DragEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefCallback,
} from "react";

import { Button } from "./button.tsx";
import {
  acceptNames,
  acceptsType,
  checkFiles,
  describeRules,
  joinOr,
  useFileDialog,
} from "./files.ts";
import type { FileRejection, FileRules } from "./files.ts";
import { iconCamera, iconCircleAlert, iconUpload } from "./icon-set.ts";
import { renderIcon } from "./icon.tsx";
import type { IconSlot } from "./icon.tsx";
import { media } from "./media.stylex.ts";
import { motion, color, radius, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/**
 * Where a drag of files stands: none under way, files over the page, or
 * over the zone and taken, turned away, or of kinds the browser will not
 * say until they are dropped (Safari keeps them to itself).
 */
export type DragState = "idle" | "page" | "accept" | "reject" | "unknown";

export interface DropZoneOptions extends FileRules {
  /**
   * Takes more than one file at a time.
   * @default true
   */
  multiple?: boolean;
  /**
   * How many files are already held, counted against `maxFiles`.
   * @default 0
   */
  held?: number;
  disabled?: boolean;
  /** Chooses a folder from the dialog, and takes every file in it. */
  directory?: boolean;
  /**
   * Takes files pasted anywhere on the page, such as a screenshot, while
   * no text field has focus.
   */
  paste?: boolean;
  /** A press on the zone itself does not open the dialog. */
  noClick?: boolean;
  /**
   * Called with the files that meet the rules, and the ones that did not
   * with a sentence each saying why, after a drop, a paste or a choice.
   */
  onFiles: (accepted: Array<File>, rejected: Array<FileRejection>) => void;
}

export interface DropZoneState {
  drag: DragState;
  /** How many files are being dragged, where the browser says. */
  dragCount: number;
  /** Why the files over the zone would be turned away, while they are. */
  dragProblem: string | null;
}

// A drop outside every zone would open the file in place of the page.
// One guard for the document, held while any zone is mounted.
let guards = 0;
const refuseFileDrop = (event: globalThis.DragEvent) => {
  if (!event.dataTransfer?.types.includes("Files")) {
    return;
  }
  if (event.defaultPrevented) {
    return;
  }
  event.preventDefault();
  if (event.type === "dragover") {
    event.dataTransfer.dropEffect = "none";
  }
};

function guardDocument(): () => void {
  guards += 1;
  if (guards === 1) {
    document.addEventListener("dragover", refuseFileDrop);
    document.addEventListener("drop", refuseFileDrop);
  }
  return () => {
    guards -= 1;
    if (guards === 0) {
      document.removeEventListener("dragover", refuseFileDrop);
      document.removeEventListener("drop", refuseFileDrop);
    }
  };
}

function draggedFiles(event: DragEvent<HTMLElement>) {
  const transfer = event.dataTransfer;
  const isFiles = transfer?.types.includes("Files") ?? false;
  const types = Array.from(transfer?.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.type);
  return { isFiles, types };
}

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable]") !== null
  );
}

/**
 * Everything a drop target needs, without its look: drag tracking that
 * holds up in Safari, the kinds of a drag judged before the drop, the file
 * dialog, paste, and a guard so a file dropped beside the zone does not
 * replace the page. Spread `rootProps` on the target and render `input`.
 */
export function useDropZone({
  multiple = true,
  held = 0,
  disabled = false,
  directory = false,
  paste = false,
  noClick = false,
  onFiles,
  ...rules
}: DropZoneOptions): DropZoneState & {
  rootProps: {
    ref: RefCallback<HTMLElement>;
    onDragEnter: (event: DragEvent<HTMLElement>) => void;
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    "data-drag": DragState;
    "data-disabled"?: "";
  };
  /** Opens the file dialog. */
  open: () => void;
  /** The hidden input the dialog belongs to; render it once. */
  input: ReactElement;
  /** Hands files to the zone as if they were dropped. */
  take: (files: ReadonlyArray<File>) => void;
} {
  const [state, setState] = useState<DropZoneState>({
    drag: "idle",
    dragCount: 0,
    dragProblem: null,
  });
  const targets = useRef(new Set<EventTarget>());
  const root = useRef<HTMLElement | null>(null);
  const latest = useRef({ onFiles, rules, multiple, held, disabled });
  useLayoutEffect(() => {
    latest.current = { onFiles, rules, multiple, held, disabled };
  });

  const take = useCallback((files: ReadonlyArray<File>) => {
    const now = latest.current;
    if (now.disabled || files.length === 0) {
      return;
    }
    const list = now.multiple ? [...files] : files.slice(0, 1);
    const extra = now.multiple ? [] : files.slice(1);
    const { accepted, rejected } = checkFiles(list, now.rules, now.held);
    const over = checkFiles(extra, { ...now.rules, maxFiles: 0 }).rejected;
    now.onFiles(accepted, [...rejected, ...over]);
  }, []);

  const { open, input } = useFileDialog({
    accept: rules.accept,
    multiple,
    directory,
    disabled,
    onSelect: take,
  });

  // Files over the page, by a dragover that repeats while a drag lasts:
  // a pause in it means the drag left the window or ended elsewhere.
  useEffect(() => {
    if (disabled) {
      return;
    }
    const release = guardDocument();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      targets.current.clear();
      setState((s) =>
        s.drag === "idle"
          ? s
          : { drag: "idle", dragCount: 0, dragProblem: null },
      );
    };
    const over = (event: globalThis.DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(settle, 250);
      if (targets.current.size === 0) {
        setState((s) =>
          s.drag === "page"
            ? s
            : { drag: "page", dragCount: 0, dragProblem: null },
        );
      }
    };
    const done = () => {
      clearTimeout(timer);
      settle();
    };
    document.addEventListener("dragover", over);
    document.addEventListener("drop", done);
    document.addEventListener("dragend", done);
    return () => {
      clearTimeout(timer);
      release();
      document.removeEventListener("dragover", over);
      document.removeEventListener("drop", done);
      document.removeEventListener("dragend", done);
    };
  }, [disabled]);

  useEffect(() => {
    if (!paste || disabled) {
      return;
    }
    const onPaste = (event: ClipboardEvent) => {
      if (editable(event.target)) {
        return;
      }
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length === 0) {
        return;
      }
      event.preventDefault();
      take(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [paste, disabled, take]);

  const judge = (types: ReadonlyArray<string>): DropZoneState => {
    const count = types.length;
    const remaining =
      rules.maxFiles === undefined ? Infinity : rules.maxFiles - held;
    if (count > 1 && !multiple) {
      return {
        drag: "reject",
        dragCount: count,
        dragProblem: "One file at a time",
      };
    }
    if (count > remaining) {
      return {
        drag: "reject",
        dragCount: count,
        dragProblem:
          remaining <= 0
            ? "No room for more files"
            : held > 0
              ? `Only ${remaining} more ${remaining === 1 ? "file" : "files"}`
              : `${remaining} ${remaining === 1 ? "file" : "files"} at most`,
      };
    }
    const verdicts = new Set(
      types.map((type) => acceptsType(type, rules.accept)),
    );
    if (verdicts.has(false)) {
      const kinds = joinOr(acceptNames(rules.accept));
      return {
        drag: "reject",
        dragCount: count,
        dragProblem: `${kinds.charAt(0).toUpperCase()}${kinds.slice(1)} only`,
      };
    }
    if (count === 0 || verdicts.has(null)) {
      return { drag: "unknown", dragCount: count, dragProblem: null };
    }
    return { drag: "accept", dragCount: count, dragProblem: null };
  };

  const rootProps = {
    ref: (node: HTMLElement | null) => {
      root.current = node;
    },
    onDragEnter: (event: DragEvent<HTMLElement>) => {
      const { isFiles, types } = draggedFiles(event);
      if (!isFiles || disabled) {
        return;
      }
      event.preventDefault();
      targets.current.add(event.target);
      setState(judge(types));
    },
    onDragOver: (event: DragEvent<HTMLElement>) => {
      const { isFiles } = draggedFiles(event);
      if (!isFiles) {
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect =
        disabled || state.drag === "reject" ? "none" : "copy";
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (disabled) {
        return;
      }
      targets.current.delete(event.target);
      // Leaving a child for another child keeps the drag over the zone.
      for (const target of targets.current) {
        if (
          !(target instanceof Node) ||
          !event.currentTarget.contains(target)
        ) {
          targets.current.delete(target);
        }
      }
      if (targets.current.size === 0) {
        setState({ drag: "page", dragCount: 0, dragProblem: null });
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      const { isFiles } = draggedFiles(event);
      if (!isFiles) {
        return;
      }
      event.preventDefault();
      targets.current.clear();
      setState({ drag: "idle", dragCount: 0, dragProblem: null });
      if (disabled) {
        return;
      }
      take(Array.from(event.dataTransfer.files));
    },
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (noClick || disabled || event.defaultPrevented) {
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("button, a, input, label, [role=button]")
      ) {
        return;
      }
      open();
    },
    "data-drag": state.drag,
    ...(disabled ? { "data-disabled": "" as const } : {}),
  };

  return { ...state, rootProps, open, input, take };
}

export interface DropZoneProps extends Omit<DropZoneOptions, "noClick"> {
  /**
   * What to drag, as a heading for the zone. Defaults to "Drag files here",
   * or "Drag a file here" when it takes one. Hidden on a touch screen,
   * where nothing is dragged.
   */
  title?: ReactNode;
  /**
   * Shown in place of `title` on a touch screen, such as "Add receipts" or
   * "Uploads are paused". Defaults to nothing: the button says enough.
   */
  touchTitle?: ReactNode;
  /**
   * The rules in words. Defaults to a line made from them: "PNG or JPG,
   * up to 5 MB". Pass null for none.
   */
  description?: ReactNode;
  /** The words on the button. Defaults to "Choose files" or "Choose file". */
  buttonLabel?: string;
  /**
   * On a touch screen, adds a button that opens the camera, for a photo of
   * a document or a receipt.
   */
  camera?: boolean;
  /**
   * Names the camera button.
   * @default "Take photo"
   */
  cameraLabel?: string;
  /** Defaults to an upload arrow. */
  icon?: IconSlot;
  /**
   * `md` stacks the zone's content; `sm` lays it in one row.
   * @default "md"
   */
  size?: "sm" | "md";
  /**
   * Lists the reasons files were turned away inside the zone until the next
   * drop or choice. Set false to show them yourself.
   * @default true
   */
  showRejections?: boolean;
  /** An error of the app's own, such as a failed upload. */
  error?: ReactNode;
  /**
   * What is announced after files arrive. Defaults to "Added 2 files.",
   * or "Added plan.pdf." for one, then the reason for each file turned
   * away.
   */
  announce?: (accepted: Array<File>, rejected: Array<FileRejection>) => string;
  /** Replaces the zone's content, given the drag's state. */
  children?: (state: DropZoneState & { open: () => void }) => ReactNode;
  xstyle?: stylex.StyleXStyles;
}

function defaultAnnouncement(
  accepted: Array<File>,
  rejected: Array<FileRejection>,
) {
  const added =
    accepted.length === 0
      ? ""
      : accepted.length === 1
        ? `Added ${accepted[0]?.name}.`
        : `Added ${accepted.length} files.`;
  // A reason from `validate` or `messages` may end without a period.
  const reasons = rejected.map(({ message }) =>
    /[.!?]$/.test(message) ? message : `${message}.`,
  );
  return [added, ...reasons].filter(Boolean).join(" ");
}

/**
 * A place to drop files, with a button for choosing them: drag a file
 * over it and it says whether it will be taken before the drop. On a
 * touch screen it is just the button, and with `camera` a second one that
 * opens the camera. Holds no files itself: list what `onFiles` hands back
 * with FileList.
 */
export function DropZone({
  title,
  touchTitle,
  description,
  buttonLabel,
  camera = false,
  cameraLabel = "Take photo",
  icon = iconUpload,
  size = "md",
  showRejections = true,
  error,
  announce = defaultAnnouncement,
  children,
  xstyle,
  onFiles,
  ...options
}: DropZoneProps) {
  const [rejections, setRejections] = useState<Array<FileRejection>>([]);
  const [message, setMessage] = useState("");
  const zone = useDropZone({
    ...options,
    noClick: false,
    onFiles: (accepted, rejected) => {
      setRejections(rejected);
      setMessage(announce(accepted, rejected));
      onFiles(accepted, rejected);
    },
  });
  const photo = useFileDialog({
    accept: "image/*",
    capture: "environment",
    disabled: options.disabled,
    onSelect: zone.take,
  });
  const ids = useId();
  const hintId = `${ids}-hint`;
  const errorId = `${ids}-error`;
  const multiple = options.multiple ?? true;
  const disabled = options.disabled ?? false;
  const hint = description === undefined ? describeRules(options) : description;
  const hasError =
    (error != null && error !== false) ||
    (showRejections && rejections.length > 0);
  const drag = zone.drag;

  const heading =
    drag === "reject"
      ? zone.dragProblem
      : drag === "accept" || drag === "unknown"
        ? zone.dragCount > 1
          ? `Drop to add ${zone.dragCount} files`
          : "Drop to add"
        : (title ?? (multiple ? "Drag files here" : "Drag a file here"));

  const describedBy = [hint ? hintId : "", hasError ? errorId : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      {...zone.rootProps}
      {...stylex.props(
        s.zone,
        size === "sm" ? s.row : s.stack,
        drag === "page" && s.page,
        (drag === "accept" || drag === "unknown") && s.accept,
        drag === "reject" && s.reject,
        drag === "idle" && hasError && s.invalid,
        disabled && s.disabled,
        xstyle,
      )}
    >
      {children ? (
        children({ ...zone, open: zone.open })
      ) : (
        <>
          <span
            aria-hidden="true"
            {...stylex.props(
              s.tile,
              size === "sm" && s.tileSmall,
              (drag === "accept" || drag === "unknown") && s.tileAccept,
              drag === "reject" && s.tileReject,
            )}
          >
            {renderIcon(
              drag === "reject" ? iconCircleAlert : icon,
              size === "sm" ? "md" : "lg",
            )}
          </span>
          <span {...stylex.props(s.copy, size === "sm" && s.copyRow)}>
            <span
              {...stylex.props(
                s.title,
                drag === "idle" || drag === "page" ? s.dragOnly : null,
                drag === "reject" && s.titleReject,
              )}
            >
              {heading}
            </span>
            {touchTitle != null && (drag === "idle" || drag === "page") && (
              <span {...stylex.props(s.title, s.touchTitle)}>{touchTitle}</span>
            )}
            {hint !== null && hint !== "" && (
              <span id={hintId} {...stylex.props(s.hint)}>
                {hint}
              </span>
            )}
          </span>
          <span {...stylex.props(s.actions)}>
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              {...(describedBy === ""
                ? {}
                : { "aria-describedby": describedBy })}
              onClick={zone.open}
            >
              {buttonLabel ?? (multiple ? "Choose files" : "Choose file")}
            </Button>
            {camera && (
              <Button
                variant="secondary"
                size="sm"
                icon={iconCamera}
                disabled={disabled}
                onClick={photo.open}
                xstyle={s.touchOnly}
              >
                {cameraLabel}
              </Button>
            )}
          </span>
          {hasError && (
            <span id={errorId} {...stylex.props(s.errors)}>
              {error != null && error !== false && (
                <span {...stylex.props(s.error)}>{error}</span>
              )}
              {showRejections &&
                rejections.map((rejection, index) => (
                  <span
                    // A file's name may repeat; its place in the list does not.
                    // oxlint-disable-next-line react/no-array-index-key -- see above
                    key={index}
                    {...stylex.props(s.error)}
                  >
                    {rejection.message}
                  </span>
                ))}
            </span>
          )}
        </>
      )}
      {zone.input}
      {photo.input}
      <span aria-live="polite" {...stylex.props(visuallyHidden.text)}>
        {message}
      </span>
    </div>
  );
}

const s = stylex.create({
  zone: {
    position: "relative",
    boxSizing: "border-box",
    minWidth: 0,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.strokeStrong,
    backgroundColor: {
      default: color.surfaceCanvas,
      ":hover": { default: null, [media.hover]: color.surfaceSunken },
    },
    color: color.textPrimary,
    cursor: "pointer",
    transitionProperty: "background-color, border-color",
    transitionDuration: { default: motion.fast, [media.reducedMotion]: "0s" },
  },
  stack: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 12,
    paddingBlock: { default: 28, [media.coarse]: 20 },
    paddingInline: 20,
    textAlign: "center",
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 12,
    rowGap: 8,
    padding: 12,
  },
  // Files over the page: every zone shows where they could go.
  page: {
    borderColor: color.accentStroke,
    backgroundColor: color.accentSubtle,
  },
  accept: {
    borderStyle: "solid",
    borderColor: color.accentSolid,
    backgroundColor: color.accentSubtle,
    boxShadow: `inset 0 0 0 1px ${color.accentSolid}`,
  },
  reject: {
    borderStyle: "solid",
    borderColor: color.dangerSolid,
    backgroundColor: color.dangerSubtle,
    boxShadow: `inset 0 0 0 1px ${color.dangerSolid}`,
    cursor: "no-drop",
  },
  invalid: { borderColor: color.dangerSolid },
  disabled: {
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceSunken,
    color: color.textMuted,
    cursor: "not-allowed",
  },
  tile: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceSunken,
    color: color.textSecondary,
  },
  tileSmall: { width: 32, height: 32 },
  tileAccept: {
    backgroundColor: color.accentSolid,
    color: color.accentOnSolid,
  },
  tileReject: {
    backgroundColor: color.dangerSolid,
    color: color.dangerOnSolid,
  },
  copy: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    minWidth: 0,
  },
  copyRow: { flexGrow: 1, flexBasis: 160 },
  title: {
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
  },
  // Nothing is dragged on a touch screen, so the words for it go.
  dragOnly: { display: { default: null, [media.coarse]: "none" } },
  titleReject: { color: color.dangerText },
  hint: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
  },
  touchOnly: { display: { default: "none", [media.coarse]: "inline-grid" } },
  touchTitle: { display: { default: "none", [media.coarse]: "block" } },
  errors: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    flexBasis: "100%",
  },
  error: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
});
