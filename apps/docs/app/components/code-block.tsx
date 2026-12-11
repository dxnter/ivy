import "./code-block.css";
import {
  CodeBlock as IvyCodeBlock,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "@dxnter/ui";
import { color, radius, space } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { createContext, use, useSyncExternalStore } from "react";
import type { ComponentProps, ReactNode } from "react";

/** True inside a code block, where code is not drawn as inline code. */
export const InCodeBlock = createContext(false);

/**
 * True where something else draws the code's frame: a tab of code blocks,
 * or an example's Code tab.
 */
export const Framed = createContext(false);

type CodeBlockProps = ComponentProps<"pre"> & {
  /** The language's icon, which Fumadocs passes as markup; not drawn. */
  icon?: string;
  /** A file name, from ```tsx title="app.tsx". */
  title?: string;
  "data-language"?: string;
};

/** A code sample highlighted at build time in Ivy's syntax tokens. */
export function CodeBlock({
  icon: _icon,
  title,
  children,
  className: _className,
  style: _style,
  "data-language": language,
  ...props
}: CodeBlockProps) {
  const framed = use(Framed);
  return (
    <IvyCodeBlock
      {...props}
      {...(title === undefined ? {} : { title })}
      {...(language === undefined ? {} : { language })}
      data-language={language}
      xstyle={[s.block, framed && s.framed]}
    >
      <InCodeBlock value>{children}</InCodeBlock>
    </IvyCodeBlock>
  );
}

// The reader's package manager, kept across pages and visits.
const storageKey = "ivy-docs:";
const changeEvent = "ivy-docs:storage";

function subscribe(onChange: () => void) {
  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function usePersisted(id: string | undefined, fallback: string) {
  const stored = useSyncExternalStore(
    subscribe,
    () => (id === undefined ? null : localStorage.getItem(storageKey + id)),
    () => null,
  );
  const set = (value: string) => {
    if (id !== undefined) {
      localStorage.setItem(storageKey + id, value);
      window.dispatchEvent(new Event(changeEvent));
    }
  };
  return [stored ?? fallback, set] as const;
}

/**
 * Code blocks as tabs: Fumadocs writes these for an npm command, a tab per
 * package manager, and for code blocks marked with `tab="…"`.
 */
export function CodeBlockTabs({
  defaultValue = "",
  groupId,
  children,
}: {
  defaultValue?: string;
  groupId?: string;
  persist?: boolean;
  children: ReactNode;
}) {
  // Ivy is installed with pnpm in its own docs, unless the reader picks another.
  const [value, setValue] = usePersisted(
    groupId,
    groupId === "package-manager" ? "pnpm" : defaultValue,
  );
  return (
    <Tabs
      size="sm"
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") {
          setValue(next);
        }
      }}
      xstyle={s.tabs}
    >
      <Framed value>{children}</Framed>
    </Tabs>
  );
}

export function CodeBlockTabsList({ children }: { children: ReactNode }) {
  return <TabList xstyle={s.list}>{children}</TabList>;
}

export function CodeBlockTabsTrigger({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return <Tab value={value}>{children}</Tab>;
}

export function CodeBlockTab({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return <TabPanel value={value}>{children}</TabPanel>;
}

const s = stylex.create({
  block: { marginBlock: space[4] },
  framed: {
    marginBlock: 0,
    borderWidth: 0,
    borderRadius: 0,
  },
  tabs: {
    marginBlock: space[4],
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: color.surfaceSunken,
  },
  list: {
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
    backgroundColor: color.surfaceCanvas,
  },
});
