"use client";

import {
  createElement,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type { ReactElement } from "react";

// What FileTrigger, FileInput and DropZone share: the rules a file must
// meet, the words for a file that does not, file sizes as people read them,
// the browser's file dialog, and previews of chosen pictures.

/** Why a file was not taken. */
export type FileRejectionCode =
  | "file-invalid-type"
  | "file-too-large"
  | "file-too-small"
  | "file-empty"
  | "too-many-files"
  | "file-invalid";

export interface FileRejection {
  file: File;
  code: FileRejectionCode;
  /** A sentence to show the person, naming the file. */
  message: string;
}

export interface FileRules {
  /**
   * The kinds of file taken: MIME types (`image/png`), wildcards
   * (`image/*`) or extensions (`.pdf`), as a list or a comma-separated
   * string, as the input's `accept` attribute takes them.
   */
  accept?: string | ReadonlyArray<string> | undefined;
  /** The largest file taken, in bytes. */
  maxSize?: number | undefined;
  /** The smallest file taken, in bytes. An empty file is never taken. */
  minSize?: number | undefined;
  /** How many files may be held at once. */
  maxFiles?: number | undefined;
  /**
   * A check of your own. Return a sentence saying what is wrong, or
   * nothing for a file that passes.
   */
  validate?: ((file: File) => string | null | undefined) | undefined;
  /** Replaces the sentence for a reason a file was not taken. */
  messages?:
    | Partial<
        Record<FileRejectionCode, (file: File, rules: FileRules) => string>
      >
    | undefined;
}

/** The accept list as separate entries, lower case. */
export function acceptList(accept: FileRules["accept"]): Array<string> {
  if (accept === undefined) {
    return [];
  }
  const entries = typeof accept === "string" ? accept.split(",") : accept;
  return entries.map((entry) => entry.trim().toLowerCase()).filter(Boolean);
}

// Extensions for the types a drag or an old browser may leave blank.
const extensionTypes: ReadonlyMap<string, string> = new Map([
  [".avif", "image/avif"],
  [".csv", "text/csv"],
  [".gif", "image/gif"],
  [".heic", "image/heic"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".json", "application/json"],
  [".md", "text/markdown"],
  [".mov", "video/quicktime"],
  [".mp4", "video/mp4"],
  [".pdf", "application/pdf"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".txt", "text/plain"],
  [".webp", "image/webp"],
  [".zip", "application/zip"],
]);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

/** A file's type, from its name when the browser left it blank. */
export function fileType(file: { name: string; type: string }): string {
  return file.type !== ""
    ? file.type.toLowerCase()
    : (extensionTypes.get(extensionOf(file.name)) ?? "");
}

/** Whether `accept` takes a file of this name and type. */
export function acceptsFile(
  file: { name: string; type: string },
  accept: FileRules["accept"],
): boolean {
  const entries = acceptList(accept);
  if (entries.length === 0) {
    return true;
  }
  const type = fileType(file);
  const extension = extensionOf(file.name);
  return entries.some((entry) => {
    if (entry.startsWith(".")) {
      return extension === entry;
    }
    if (entry.endsWith("/*")) {
      return type.startsWith(entry.slice(0, -1));
    }
    return type === entry;
  });
}

/** Whether `accept` could take a dragged item, known only by its type. */
export function acceptsType(
  type: string,
  accept: FileRules["accept"],
): boolean | null {
  const entries = acceptList(accept);
  if (entries.length === 0) {
    return true;
  }
  if (type === "") {
    return null;
  }
  const lower = type.toLowerCase();
  const byType = entries.filter((entry) => !entry.startsWith("."));
  if (
    byType.some((entry) =>
      entry.endsWith("/*")
        ? lower.startsWith(entry.slice(0, -1))
        : lower === entry,
    )
  ) {
    return true;
  }
  // An extension-only list cannot be judged from a type alone, unless the
  // type names an extension it lists.
  const extensions = entries.filter((entry) => entry.startsWith("."));
  if (extensions.some((ext) => extensionTypes.get(ext) === lower)) {
    return true;
  }
  return extensions.length > 0 && byType.length === 0 ? null : false;
}

const typeNames: ReadonlyMap<string, string> = new Map([
  ["image/*", "images"],
  ["video/*", "videos"],
  ["audio/*", "audio"],
  ["text/*", "text files"],
  ["application/pdf", "PDF"],
  ["image/jpeg", "JPG"],
  ["image/png", "PNG"],
  ["image/svg+xml", "SVG"],
  ["text/csv", "CSV"],
  ["text/plain", "TXT"],
  ["application/json", "JSON"],
  ["application/zip", "ZIP"],
]);

/** "a, b or c". */
export function joinOr(words: ReadonlyArray<string>): string {
  if (words.length <= 1) {
    return words[0] ?? "";
  }
  return `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;
}

/**
 * The kinds a list accepts, as short names: `["PDF", "PNG"]`, or
 * `["images"]` for a wildcard. Empty when anything is accepted.
 */
export function acceptNames(accept: FileRules["accept"]): Array<string> {
  const names: Array<string> = [];
  for (const entry of acceptList(accept)) {
    const name =
      typeNames.get(entry) ??
      (entry.startsWith(".")
        ? entry.slice(1).toUpperCase()
        : (entry.split("/")[1]?.toUpperCase() ?? entry));
    if (!names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * The kinds a list accepts, as the end of a sentence: "a PDF, PNG or
 * JPG", "an image". Empty when anything is accepted.
 */
export function describeAccept(accept: FileRules["accept"]): string {
  const singular: ReadonlyMap<string, string> = new Map([
    ["images", "image"],
    ["videos", "video"],
    ["audio", "audio file"],
    ["text files", "text file"],
  ]);
  const names = acceptNames(accept).map((name) => singular.get(name) ?? name);
  if (names.length === 0) {
    return "";
  }
  const listed = joinOr(names);
  // "an MP4", "an image", "a PNG": by the sound of the first letter.
  return `${/^([AEFHILMNORSX][A-Z0-9]|[aeiou])/.test(listed) ? "an" : "a"} ${listed}`;
}

/**
 * The rules as a hint to show before anyone chooses: "PNG or JPG, up to
 * 5 MB", "Images, up to 3 files". Empty when there are no rules to tell.
 */
export function describeRules(rules: FileRules, locale?: string): string {
  const names = acceptNames(rules.accept);
  const parts: Array<string> = [];
  if (names.length > 0) {
    const kinds = joinOr(names);
    parts.push(kinds.charAt(0).toUpperCase() + kinds.slice(1));
  }
  if (rules.maxSize !== undefined) {
    parts.push(`up to ${formatFileSize(rules.maxSize, locale)}`);
  }
  if (rules.maxFiles !== undefined && rules.maxFiles > 1) {
    parts.push(`${rules.maxFiles} files at most`);
  }
  const hint = parts.join(", ");
  return hint.charAt(0).toUpperCase() + hint.slice(1);
}

const sizeUnits = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

// A list of uploads formats every row's size and percent on each progress
// event, so each formatter is built once per locale and kept.
const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(
  locale: string | undefined,
  key: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const id = `${locale ?? ""}|${key}`;
  let format = numberFormats.get(id);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(id, format);
  }
  return format;
}

/** A size as people read it: 820 kB, 4.2 MB. Decimal, as Finder counts. */
export function formatFileSize(bytes: number, locale?: string): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < sizeUnits.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return numberFormat(locale, sizeUnits[unit] ?? "byte", {
    style: "unit",
    unit: sizeUnits[unit],
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: unit < 2 ? 0 : 1,
  }).format(value);
}

/** A fraction from 0 to 1 as a percent, such as an upload's progress. */
export function formatPercent(fraction: number, locale?: string): string {
  return numberFormat(locale, "percent", { style: "percent" }).format(fraction);
}

const defaultMessages: Record<
  FileRejectionCode,
  (file: File, rules: FileRules) => string
> = {
  "file-invalid-type": (file, rules) =>
    `${file.name} must be ${describeAccept(rules.accept)}.`,
  "file-too-large": (file, rules) =>
    `${file.name} must be smaller than ${formatFileSize(rules.maxSize ?? 0)}.`,
  "file-too-small": (file, rules) =>
    `${file.name} must be larger than ${formatFileSize(rules.minSize ?? 0)}.`,
  "file-empty": (file) => `${file.name} is empty.`,
  "too-many-files": (_file, rules) =>
    rules.maxFiles === 1
      ? "You can only add one file."
      : `You can only add up to ${rules.maxFiles} files.`,
  "file-invalid": (file) => `${file.name} cannot be added.`,
};

function reject(
  file: File,
  code: FileRejectionCode,
  rules: FileRules,
  message?: string,
): FileRejection {
  const word = rules.messages?.[code] ?? defaultMessages[code];
  return { file, code, message: message ?? word(file, rules) };
}

/** What `checkFiles` makes of a set of files. */
export interface FileCheck {
  accepted: Array<File>;
  rejected: Array<FileRejection>;
}

/**
 * Sorts files into the ones the rules take and the ones they turn away,
 * each with a sentence saying why. `held` is how many files are already
 * held, counted against `maxFiles`.
 */
export function checkFiles(
  files: ReadonlyArray<File>,
  rules: FileRules,
  held = 0,
): FileCheck {
  const accepted: Array<File> = [];
  const rejected: Array<FileRejection> = [];
  for (const file of files) {
    if (!acceptsFile(file, rules.accept)) {
      rejected.push(reject(file, "file-invalid-type", rules));
    } else if (file.size === 0) {
      rejected.push(reject(file, "file-empty", rules));
    } else if (rules.maxSize !== undefined && file.size > rules.maxSize) {
      rejected.push(reject(file, "file-too-large", rules));
    } else if (rules.minSize !== undefined && file.size < rules.minSize) {
      rejected.push(reject(file, "file-too-small", rules));
    } else {
      const problem = rules.validate?.(file);
      if (problem != null && problem !== "") {
        rejected.push(reject(file, "file-invalid", rules, problem));
      } else if (
        rules.maxFiles !== undefined &&
        held + accepted.length >= rules.maxFiles
      ) {
        rejected.push(reject(file, "too-many-files", rules));
      } else {
        accepted.push(file);
      }
    }
  }
  return { accepted, rejected };
}

/** Sets an input's files to exactly these, where the browser allows it. */
export function setInputFiles(
  input: HTMLInputElement | null,
  files: ReadonlyArray<File>,
): void {
  if (input === null || typeof DataTransfer === "undefined") {
    return;
  }
  const current = Array.from(input.files ?? []);
  if (
    current.length === files.length &&
    current.every((file, i) => file === files[i])
  ) {
    return;
  }
  try {
    const transfer = new DataTransfer();
    for (const file of files) {
      transfer.items.add(file);
    }
    input.files = transfer.files;
  } catch {
    // An old browser without a writable FileList keeps what it has.
  }
}

export interface FileDialogOptions {
  /** As FileRules' `accept`. */
  accept?: FileRules["accept"];
  /** Lets the person choose more than one file. */
  multiple?: boolean | undefined;
  /** Chooses a folder and takes every file in it. */
  directory?: boolean | undefined;
  /**
   * On a phone, opens the camera: `environment` the back one, `user` the
   * front one. Only a hint; the browser may offer its usual choices.
   */
  capture?: "user" | "environment" | undefined;
  disabled?: boolean | undefined;
  /** The files chosen. Not called when the dialog is canceled. */
  onSelect: (files: Array<File>) => void;
  /** The dialog closed without a choice. */
  onCancel?: (() => void) | undefined;
}

/** The dialog from `useFileDialog`: a press calls `open`; render `input` once. */
export interface FileDialog {
  open: () => void;
  input: ReactElement;
}

/**
 * The browser's file dialog, behind a hidden input: render `input` once
 * and call `open` from a press. Choosing the same file twice in a row
 * still reports it.
 */
export function useFileDialog({
  accept,
  multiple = false,
  directory = false,
  capture,
  disabled = false,
  onSelect,
  onCancel,
}: FileDialogOptions): FileDialog {
  const ref = useRef<HTMLInputElement | null>(null);
  const cancel = useEffectEvent(() => onCancel?.());

  useEffect(() => {
    const input = ref.current;
    if (input === null) {
      return;
    }
    const onInputCancel = () => cancel();
    input.addEventListener("cancel", onInputCancel);
    return () => input.removeEventListener("cancel", onInputCancel);
  }, []);

  const open = useCallback(() => {
    const input = ref.current;
    if (input === null || disabled) {
      return;
    }
    input.value = "";
    input.click();
  }, [disabled]);

  const list = acceptList(accept);
  // oxlint-disable-next-line react/refs -- hands the ref to the input, as a JSX ref prop does; nothing reads it during render
  const input = createElement("input", {
    ref,
    type: "file",
    tabIndex: -1,
    "aria-hidden": true,
    hidden: true,
    disabled,
    multiple: multiple || directory,
    ...(list.length > 0 ? { accept: list.join(",") } : {}),
    ...(capture === undefined ? {} : { capture }),
    ...(directory ? { webkitdirectory: "", directory: "" } : {}),
    onChange: (event: { currentTarget: HTMLInputElement }) => {
      const files = Array.from(event.currentTarget.files ?? []);
      if (files.length > 0) {
        onSelect(files);
      }
    },
  });
  return { open, input };
}

/**
 * A URL for showing a file, such as a chosen picture's preview, released
 * when the file changes or the component goes.
 */
export function useObjectUrl(file: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (file == null || typeof URL.createObjectURL !== "function") {
      return;
    }
    const next = URL.createObjectURL(file);
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is a browser resource made and released with the file
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return file == null ? null : url;
}
