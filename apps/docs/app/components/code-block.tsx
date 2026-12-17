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
const packageManagers = ["pnpm", "npm", "yarn", "bun"];

/**
 * Runs in the head before the page paints: marks the document with the
 * package manager the reader chose, so a prerendered page shows that tab
 * from its first frame, before it hydrates and reads the choice itself.
 */
export const packageManagerScript = `try{var m=localStorage.getItem(${JSON.stringify(`${storageKey}package-manager`)});if(${JSON.stringify(packageManagers)}.indexOf(m)>0)document.documentElement.dataset.packageManager=m}catch(e){}`;

// Until the page hydrates, React's markup shows pnpm's tab. These rules show
// the chosen manager's instead, as the tabs will once they read the choice,
// so the command does not change under the reader. Every panel is in the
// markup for them to show.
const unhydrated = packageManagers
  .slice(1)
  .map(
    (
      manager,
    ) => `html[data-package-manager="${manager}"] [data-package-tabs="unhydrated"] [role="tab"] {
  color: var(--ivy-text-secondary);
}
html[data-package-manager="${manager}"] [data-package-tabs="unhydrated"] [role="tab"][data-package-manager="${manager}"] {
  color: var(--ivy-text-primary);
}
html[data-package-manager="${manager}"] [data-package-tabs="unhydrated"] [role="tabpanel"]:not(:has([data-package-manager="${manager}"])) {
  display: none;
}
html[data-package-manager="${manager}"] [data-package-tabs="unhydrated"] [role="tabpanel"]:has([data-package-manager="${manager}"]) {
  display: block;
}`,
  )
  .join("\n");

function subscribe(onChange: () => void) {
  window.addEventListener(changeEvent, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(changeEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const noSubscription = () => () => {};

/** Whether this render runs in the browser after hydration. */
const useHydrated = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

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
  const packages = groupId === "package-manager";
  const [value, setValue] = usePersisted(
    groupId,
    packages ? "pnpm" : defaultValue,
  );
  const hydrated = useHydrated();
  const tabs = (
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
      <Framed value>
        <PackageTabs value={packages}>{children}</PackageTabs>
      </Framed>
    </Tabs>
  );
  return packages ? (
    <div
      data-package-tabs={hydrated ? "hydrated" : "unhydrated"}
      {...stylex.props(s.contents)}
    >
      <style dangerouslySetInnerHTML={{ __html: unhydrated }} />
      {tabs}
    </div>
  ) : (
    tabs
  );
}

/** True inside tabs of package managers, whose panels all stay in the
 * markup. */
const PackageTabs = createContext(false);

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
  const packages = use(PackageTabs);
  return (
    <Tab value={value} {...(packages ? { "data-package-manager": value } : {})}>
      {children}
    </Tab>
  );
}

export function CodeBlockTab({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  const packages = use(PackageTabs);
  return packages ? (
    <TabPanel value={value} keepMounted>
      <div data-package-manager={value}>{children}</div>
    </TabPanel>
  ) : (
    <TabPanel value={value}>{children}</TabPanel>
  );
}

const s = stylex.create({
  contents: { display: "contents" },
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
