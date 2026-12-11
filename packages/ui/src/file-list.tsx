"use client";

import * as stylex from "@stylexjs/stylex";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ComponentProps, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { fileType, formatFileSize, useObjectUrl } from "./files.ts";
import {
  iconCircleAlert,
  iconCircleCheck,
  iconFile,
  iconFileText,
  iconFilm,
  iconImage,
  iconRotateCw,
  iconX,
} from "./icon-set.ts";
import type { IconDefinition } from "./icon.tsx";
import { Icon } from "./icon.tsx";
import { Image } from "./image.tsx";
import { useRenderLink } from "./link.tsx";
import type { RenderLink } from "./link.tsx";
import { media } from "./media.stylex.ts";
import { Progress } from "./progress.tsx";
import { color, radius, text } from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

/**
 * Where a file stands: held and going nowhere (`idle`), waiting its turn,
 * on its way, there, or failed.
 */
export type FileStatus = "idle" | "queued" | "uploading" | "done" | "error";

export interface QueuedFile<Result = unknown> {
  /** Stable for the file's life in the queue; use it as the row's key. */
  id: string;
  file: File;
  status: FileStatus;
  /** From 0 to 1 while uploading; null while the amount is unknown. */
  progress: number | null;
  /** Why it failed, while it has. */
  error: string | null;
  /** What `upload` resolved with, once done. */
  result: Result | undefined;
}

export interface UploadContext {
  /** Aborts when the file is removed or its upload canceled. */
  signal: AbortSignal;
  /** Reports how far along it is, from 0 to 1, or null if unknown. */
  onProgress: (fraction: number | null) => void;
}

export interface FileQueueOptions<Result> {
  /**
   * Sends one file, resolving when it arrives and rejecting with an Error
   * whose message says why it did not. Without it the queue only holds
   * files, each `idle`.
   */
  upload?: (file: File, context: UploadContext) => Promise<Result>;
  /**
   * How many files go at once.
   * @default 3
   */
  concurrency?: number;
  /** Files held from the start. */
  initial?: ReadonlyArray<File>;
  /** Called as each file arrives. */
  onDone?: (item: QueuedFile<Result>) => void;
  /** Called as each file fails. */
  onError?: (item: QueuedFile<Result>) => void;
}

export interface FileQueue<Result> {
  items: Array<QueuedFile<Result>>;
  /** Adds files to the end, and starts them if there is an `upload`. */
  add: (files: ReadonlyArray<File>) => Array<QueuedFile<Result>>;
  /** Takes a file out, stopping its upload. */
  remove: (id: string) => void;
  /** Stops a file's upload and marks it failed, so it can be retried. */
  cancel: (id: string) => void;
  /** Sends a failed file again. */
  retry: (id: string) => void;
  /** Takes every file out, stopping any upload. */
  clear: () => void;
  /** Changes a file's state by hand, for uploads run elsewhere. */
  update: (id: string, patch: Partial<Omit<QueuedFile<Result>, "id">>) => void;
  /** Whether any file is waiting or on its way. */
  busy: boolean;
  /**
   * A sentence about the last file to arrive or fail, for a polite live
   * region: FileList's `announcement`.
   */
  announcement: string;
}

let nextId = 0;

/**
 * A list of files and their uploads: add what a DropZone or FileInput
 * hands back, and with `upload` each one is sent, a few at a time, with
 * progress, canceling and retrying. Removing a file stops its upload.
 */
export function useFileQueue<Result = unknown>({
  upload,
  concurrency = 3,
  initial,
  onDone,
  onError,
}: FileQueueOptions<Result> = {}): FileQueue<Result> {
  const make = (file: File): QueuedFile<Result> => {
    nextId += 1;
    return {
      id: `file-${nextId}`,
      file,
      status: upload ? "queued" : "idle",
      progress: null,
      error: null,
      result: undefined,
    };
  };
  const [items, setItems] = useState<Array<QueuedFile<Result>>>(() =>
    (initial ?? []).map(make),
  );
  const [announcement, setAnnouncement] = useState("");
  const controllers = useRef(new Map<string, AbortController>());
  const latest = useRef({ upload, onDone, onError });
  useLayoutEffect(() => {
    latest.current = { upload, onDone, onError };
  });

  const update = useCallback(
    (id: string, patch: Partial<Omit<QueuedFile<Result>, "id">>) =>
      setItems((list) =>
        list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      ),
    [],
  );

  // Starts waiting files while fewer than `concurrency` are on their way.
  useEffect(() => {
    const send = latest.current.upload;
    if (!send) {
      return;
    }
    const going = items.filter((item) => item.status === "uploading").length;
    const next = items
      .filter(
        (item) => item.status === "queued" && !controllers.current.has(item.id),
      )
      .slice(0, Math.max(0, concurrency - going));
    for (const item of next) {
      const controller = new AbortController();
      controllers.current.set(item.id, controller);
      update(item.id, { status: "uploading", progress: 0, error: null });
      send(item.file, {
        signal: controller.signal,
        onProgress: (fraction) => {
          if (!controller.signal.aborted) {
            update(item.id, { progress: fraction });
          }
        },
      }).then(
        (result) => {
          if (controller.signal.aborted) {
            return;
          }
          controllers.current.delete(item.id);
          const done = {
            ...item,
            status: "done" as const,
            progress: 1,
            error: null,
            result,
          };
          update(item.id, { status: "done", progress: 1, result });
          setAnnouncement(`${item.file.name} uploaded.`);
          latest.current.onDone?.(done);
        },
        (error_: unknown) => {
          if (controller.signal.aborted) {
            return;
          }
          controllers.current.delete(item.id);
          const error =
            error_ instanceof Error && error_.message !== ""
              ? error_.message
              : "Could not upload.";
          update(item.id, { status: "error", error });
          // A reason from the app's upload may end without a period.
          const reason = /[.!?]$/.test(error) ? error : `${error}.`;
          setAnnouncement(`${item.file.name} failed to upload. ${reason}`);
          latest.current.onError?.({ ...item, status: "error", error });
        },
      );
    }
  }, [items, concurrency, update]);

  // Nothing keeps sending once the list is gone.
  useEffect(() => {
    const all = controllers.current;
    return () => {
      for (const controller of all.values()) {
        controller.abort();
      }
      all.clear();
    };
  }, []);

  const stop = (id: string) => {
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);
  };

  const add = (files: ReadonlyArray<File>) => {
    const added = files.map(make);
    setItems((list) => [...list, ...added]);
    return added;
  };

  return {
    items,
    add,
    remove: (id) => {
      stop(id);
      setItems((list) => list.filter((item) => item.id !== id));
    },
    cancel: (id) => {
      stop(id);
      update(id, {
        status: "error",
        error: "Upload canceled",
        progress: null,
      });
    },
    retry: (id) => {
      stop(id);
      update(id, { status: "queued", error: null, progress: null });
    },
    clear: () => {
      for (const id of controllers.current.keys()) {
        stop(id);
      }
      setItems([]);
    },
    update,
    busy: items.some(
      (item) => item.status === "queued" || item.status === "uploading",
    ),
    announcement,
  };
}

export interface FileListProps extends Omit<
  ComponentProps<"ul">,
  "className" | "style"
> {
  /**
   * Read out politely as it changes, such as `useFileQueue`'s
   * `announcement`, so an upload that ends out of sight is still heard.
   */
  announcement?: string;
  xstyle?: stylex.StyleXStyles;
  /** `FileRow`s. */
  children: ReactNode;
}

/**
 * Files chosen or on their way, one FileRow each. Name it with
 * `aria-label` when nothing nearby does.
 */
export function FileList({
  announcement,
  xstyle,
  children,
  ...props
}: FileListProps) {
  return (
    <>
      <ul {...props} {...stylex.props(s.list, xstyle)}>
        {children}
      </ul>
      {announcement !== undefined && (
        <span aria-live="polite" {...stylex.props(visuallyHidden.text)}>
          {announcement}
        </span>
      )}
    </>
  );
}

export interface FileRowProps {
  /** The file. Or describe one already stored with `name`, `size` and `type`. */
  file?: File;
  /** Overrides the file's name, or names a stored one. */
  name?: string;
  /** In bytes. */
  size?: number;
  /** The MIME type, for the icon when there is no preview. */
  type?: string;
  /** @default "idle" */
  status?: FileStatus;
  /** From 0 to 1 while uploading; null while unknown. */
  progress?: number | null;
  /**
   * Why it failed.
   * @default "Could not upload."
   */
  error?: ReactNode;
  /**
   * A picture of the file: a URL, true for a preview made from an image `file`,
   * or false for the kind's icon.
   * @default true
   */
  preview?: string | boolean;
  /** Extra words on the second line, such as who added it. */
  description?: ReactNode;
  /** Makes the name a link, such as to download it. */
  href?: string;
  renderLink?: RenderLink;
  /** Shows a remove button. */
  onRemove?: () => void;
  /** While uploading, shows a button that stops it. */
  onCancel?: () => void;
  /** Once failed, shows a button that tries again. */
  onRetry?: () => void;
  /** More controls at the end, such as a Menu. */
  actions?: ReactNode;
  /** How sizes and percentages are written. Defaults to the browser's language. */
  locale?: string;
  xstyle?: stylex.StyleXStyles;
}

function kindIcon(type: string): IconDefinition {
  if (type.startsWith("image/")) {
    return iconImage;
  }
  if (type.startsWith("video/")) {
    return iconFilm;
  }
  if (
    type.startsWith("text/") ||
    type === "application/pdf" ||
    type === "application/json"
  ) {
    return iconFileText;
  }
  return iconFile;
}

/**
 * One file: a preview or its kind's icon, its name and size, where its
 * upload stands, and buttons to cancel, retry or remove it, each named
 * for the file so a list of them reads clearly.
 */
export function FileRow({
  file,
  name: ownName,
  size: ownSize,
  type: ownType,
  status = "idle",
  progress = null,
  error,
  preview = true,
  description,
  href,
  renderLink: ownRenderLink,
  onRemove,
  onCancel,
  onRetry,
  actions,
  locale,
  xstyle,
}: FileRowProps) {
  const name = ownName ?? file?.name ?? "Untitled file";
  const bytes = ownSize ?? file?.size;
  const type = ownType ?? (file ? fileType(file) : "");
  const isImage = type.startsWith("image/");
  const objectUrl = useObjectUrl(
    preview === true && isImage && file !== undefined ? file : null,
  );
  const picture = typeof preview === "string" ? preview : objectUrl;
  const renderLink = useRenderLink(ownRenderLink);
  const failed = status === "error";
  const percent =
    progress === null
      ? null
      : new Intl.NumberFormat(locale, { style: "percent" }).format(progress);

  const meta: Array<ReactNode> = [];
  if (bytes !== undefined) {
    meta.push(formatFileSize(bytes, locale));
  }
  if (status === "queued") {
    meta.push("Waiting");
  }
  if (status === "uploading") {
    meta.push(percent === null ? "Uploading" : `Uploading, ${percent}`);
  }
  if (status === "done") {
    meta.push(
      <span {...stylex.props(s.done)}>
        <Icon icon={iconCircleCheck} size="xs" />
        Uploaded
      </span>,
    );
  }
  if (description != null) {
    meta.push(description);
  }

  return (
    <li {...stylex.props(s.row, failed && s.rowFailed, xstyle)}>
      <span {...stylex.props(s.thumb)}>
        {picture ? (
          <Image
            src={picture}
            alt=""
            width={40}
            height={40}
            radius="control"
            outlined
            loading="eager"
          />
        ) : (
          <span aria-hidden="true" {...stylex.props(s.kind)}>
            <Icon icon={kindIcon(type)} size="md" />
          </span>
        )}
      </span>
      <span {...stylex.props(s.body)}>
        {href !== undefined ? (
          renderLink({ href, children: name, ...stylex.props(s.name, s.link) })
        ) : (
          <span {...stylex.props(s.name)}>{name}</span>
        )}
        <span {...stylex.props(s.meta)}>
          {meta.map((part, index) => (
            // Parts are fixed in order: size, status, description.
            // oxlint-disable-next-line react/no-array-index-key -- see above
            <span key={index} {...stylex.props(s.part, index > 0 && s.dotted)}>
              {part}
            </span>
          ))}
        </span>
        {failed && (
          <span {...stylex.props(s.error)}>
            <Icon icon={iconCircleAlert} size="xs" xstyle={s.errorIcon} />
            <span>{error ?? "Could not upload."}</span>
          </span>
        )}
      </span>
      <span {...stylex.props(s.end)}>
        {status === "uploading" && (
          <Progress
            value={progress === null ? null : progress * 100}
            label={`Uploading ${name}`}
            hideLabel
            shape="ring"
            size="md"
          />
        )}
        {status === "uploading" && onCancel && (
          <IconButton
            label={`Cancel upload of ${name}`}
            icon={iconX}
            size="sm"
            onClick={onCancel}
          />
        )}
        {failed && onRetry && (
          <IconButton
            label={`Retry ${name}`}
            icon={iconRotateCw}
            size="sm"
            onClick={onRetry}
          />
        )}
        {actions}
        {onRemove && !(status === "uploading" && onCancel) && (
          <IconButton
            label={`Remove ${name}`}
            icon={iconX}
            size="sm"
            onClick={onRemove}
          />
        )}
      </span>
    </li>
  );
}

const s = stylex.create({
  list: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    margin: 0,
    padding: 0,
    listStyle: "none",
    minWidth: 0,
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minWidth: 0,
    padding: 8,
    paddingInlineEnd: { default: 6, [media.coarse]: 4 },
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeDefault,
    backgroundColor: color.surfaceRaised,
  },
  rowFailed: { borderColor: color.dangerStroke },
  thumb: { display: "grid", flexShrink: 0 },
  kind: {
    display: "grid",
    placeItems: "center",
    width: 40,
    height: 40,
    borderRadius: radius.control,
    backgroundColor: color.surfaceSunken,
    color: color.textSecondary,
  },
  body: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minWidth: 0,
  },
  name: {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: text.bodySize,
    lineHeight: text.bodyLeading,
    fontWeight: 500,
    color: color.textPrimary,
  },
  link: {
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, [media.hover]: "underline" },
    },
    textUnderlineOffset: 3,
    borderRadius: 2,
    outlineOffset: 2,
    outlineColor: color.focus,
    outlineWidth: 2,
    outlineStyle: { default: "none", ":focus-visible": "solid" },
  },
  meta: {
    display: "flex",
    flexWrap: "wrap",
    columnGap: 8,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  part: { display: "inline-flex", alignItems: "center", gap: 4 },
  // A dot between parts, drawn with empty alternative text so it is not
  // read aloud.
  dotted: {
    "::before": {
      content: '"·" / ""',
      marginInlineEnd: 4,
      color: color.textMuted,
    },
  },
  done: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    color: color.successText,
  },
  error: {
    display: "flex",
    alignItems: "flex-start",
    gap: 4,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.dangerText,
  },
  errorIcon: { marginTop: 3, flexShrink: 0 },
  end: {
    display: "flex",
    alignItems: "center",
    gap: 2,
    flexShrink: 0,
  },
});
