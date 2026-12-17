import { RuleTester } from "oxlint/plugins-dev";

import { noBrowserStateInRender } from "./no-browser-state-in-render.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;

new RuleTester().run("no-browser-state-in-render", noBrowserStateInRender, {
  valid: [
    // Event handlers, effects and callbacks run after render.
    `function Share() {
      return <Button onClick={() => navigator.share({ url: location.href })}>Share</Button>;
    }`,
    `function Width() {
      const [width, setWidth] = useState(0);
      useEffect(() => setWidth(window.innerWidth), []);
      return <p>{width}</p>;
    }`,
    `function useTitle(title) {
      useLayoutEffect(() => { document.title = title; }, [title]);
    }`,
    `function Copy({ text }) {
      const copy = useCallback(() => navigator.clipboard.writeText(text), [text]);
      return <Button onClick={copy}>Copy</Button>;
    }`,
    `function useLog() {
      return useEffectEvent(() => localStorage.setItem("seen", "1"));
    }`,
    // useSyncExternalStore reads the browser with a server snapshot.
    `function useWide() {
      return useSyncExternalStore(
        subscribe,
        () => matchMedia("(min-width: 640px)").matches,
        () => false,
      );
    }`,
    `function readStored(key) { return localStorage.getItem(key); }
    function Panel({ storageKey }) {
      const stored = useSyncExternalStore(subscribe, () => readStored(storageKey), () => null);
      return <p>{stored}</p>;
    }`,
    // A ref read in an effect.
    `function Measure() {
      const box = useRef(null);
      useEffect(() => { box.current.style.width = innerWidth + "px"; });
      return <div ref={box} />;
    }`,
    // A typeof check reads nothing.
    `function Flag() {
      const server = typeof window === "undefined";
      return <p>{String(server)}</p>;
    }`,
    // Not a component or a hook: lower case, or no JSX returned.
    `function width() { return window.innerWidth; }`,
    `function Width() { return window.innerWidth; }`,
    `const render = () => <p>{window.innerWidth}</p>;`,
    // A local variable of the same name.
    `function Page({ location }) { return <p>{location.pathname}</p>; }`,
    `function Page() {
      const document = useDocument();
      return <h1>{document.title}</h1>;
    }`,
    // A helper not called in render, or called from a handler.
    `function readStored(key) { return localStorage.getItem(key); }
    function Panel({ storageKey }) {
      return <Button onClick={() => readStored(storageKey)}>Load</Button>;
    }`,
    // A helper two calls away is not followed.
    `function raw(key) { return localStorage.getItem(key); }
    function parsed(key) { return JSON.parse(raw(key)); }
    function Panel({ storageKey }) {
      const value = parsed(storageKey);
      return <p>{value}</p>;
    }`,
    // react/purity reports these in the body and in useMemo.
    `function Clock() { const now = Date.now(); return <p>{now}</p>; }`,
    `function Clock() { const now = useMemo(() => Date.now(), []); return <p>{now}</p>; }`,
    `function Clock() { const at = useRef(performance.now()); return <p />; }`,
    // A helper that makes a value, called in the body: react/purity's call.
    `function stamp() { return Date.now(); }
    function Clock() { const now = stamp(); return <p>{now}</p>; }`,
    // A date of a given time is the same everywhere.
    `function Day() { const [day] = useState(() => new Date(2026, 0, 5)); return <p>{String(day)}</p>; }`,
    // A function handed to a hook that does not call it in render.
    `function Clock() { const tick = useCallback(Date.now, []); return <Button onClick={tick} />; }`,
    // Types are not reads.
    `function useSize(): typeof innerWidth { return 0; }`,
  ].map((code) => ({ ...jsx, code })),
  invalid: [
    {
      code: `function Width() { return <p>{window.innerWidth}</p>; }`,
      errors: [{ messageId: "read", data: { name: "window.innerWidth" } }],
    },
    {
      code: `function Width() { const width = innerWidth; return <p>{width}</p>; }`,
      errors: [{ messageId: "read", data: { name: "innerWidth" } }],
    },
    {
      code: `const Row = memo(function Row() {
        return <p>{navigator.platform}</p>;
      });`,
      errors: [{ messageId: "read", data: { name: "navigator.platform" } }],
    },
    {
      code: `function useDark() {
        return matchMedia("(prefers-color-scheme: dark)").matches;
      }`,
      errors: [{ messageId: "read", data: { name: "matchMedia()" } }],
    },
    // A typeof guard does not make the read safe: the server and the
    // browser still take different branches.
    {
      code: `function useStored(key) {
        return typeof window === "undefined" ? null : window.localStorage.getItem(key);
      }`,
      errors: [{ messageId: "read", data: { name: "window.localStorage" } }],
    },
    // Initializers run during the first render.
    {
      code: `function Theme() {
        const [dark] = useState(() => document.documentElement.classList.contains("dark"));
        return <p>{String(dark)}</p>;
      }`,
      errors: [
        { messageId: "read", data: { name: "document.documentElement" } },
      ],
    },
    {
      code: `function Size() {
        const size = useMemo(() => screen.width, []);
        return <p>{size}</p>;
      }`,
      errors: [{ messageId: "read", data: { name: "screen.width" } }],
    },
    {
      code: `function useCount() {
        const [count] = useReducer(reduce, 0, () => Number(sessionStorage.count));
        return count;
      }`,
      errors: [{ messageId: "read", data: { name: "sessionStorage.count" } }],
    },
    // One level into a function of this file.
    {
      code: `function readStored(key) {
        if (!key || typeof window === "undefined") return undefined;
        return window.localStorage.getItem(key) === "hidden";
      }
      function Provider({ storageKey, children }) {
        const [hidden] = useState(() => readStored(storageKey) ?? false);
        return <Context value={hidden}>{children}</Context>;
      }`,
      errors: [
        {
          messageId: "readVia",
          data: { helper: "readStored", name: "window.localStorage" },
        },
      ],
    },
    {
      code: `const readStored = () => localStorage.getItem("size");
      function Split() {
        const [saved] = useState(readStored);
        return <div>{saved}</div>;
      }`,
      errors: [
        {
          messageId: "readVia",
          data: { helper: "readStored", name: "localStorage.getItem" },
        },
      ],
    },
    {
      code: `function Page() {
        const path = current();
        function current() { return location.pathname; }
        return <p>{path}</p>;
      }`,
      errors: [
        {
          messageId: "readVia",
          data: { helper: "current", name: "location.pathname" },
        },
      ],
    },
    // Values that change on every call, where react/purity does not look.
    {
      code: `function Clock() {
        const [now] = useState(() => Date.now());
        return <p>{now}</p>;
      }`,
      errors: [{ messageId: "impure", data: { name: "Date.now()" } }],
    },
    {
      code: `function Clock() {
        const [now] = useState(() => new Date());
        return <p>{String(now)}</p>;
      }`,
      errors: [{ messageId: "impure", data: { name: "new Date()" } }],
    },
    {
      code: `function useSeed() {
        const [seed] = useState(() => Math.random() + performance.now());
        return seed;
      }`,
      errors: [
        { messageId: "impure", data: { name: "Math.random()" } },
        { messageId: "impure", data: { name: "performance.now()" } },
      ],
    },
    {
      code: `function Field() {
        const id = useRef(crypto.randomUUID());
        const key = useMemo(() => crypto.randomUUID(), []);
        return <input id={id.current} key={key} />;
      }`,
      errors: [
        { messageId: "impure", data: { name: "crypto.randomUUID()" } },
        { messageId: "impure", data: { name: "crypto.randomUUID()" } },
      ],
    },
    {
      code: `function stamp() { return Date.now(); }
      function Clock() {
        const [now] = useState(stamp);
        const later = useMemo(() => stamp() + 1, []);
        return <p>{now + later}</p>;
      }`,
      errors: [
        {
          messageId: "impureVia",
          data: { helper: "stamp", name: "Date.now()" },
        },
        {
          messageId: "impureVia",
          data: { helper: "stamp", name: "Date.now()" },
        },
      ],
    },
    // The same functions handed to a hook uncalled, which React calls
    // during render.
    {
      code: `function Clock() {
        const [now] = useState(Date.now);
        const [seed] = useReducer(reduce, null, Math.random);
        const key = useMemo(crypto.randomUUID, []);
        return <p key={key}>{now + seed}</p>;
      }`,
      errors: [
        {
          messageId: "impurePassed",
          data: { hook: "useState", name: "Date.now" },
        },
        {
          messageId: "impurePassed",
          data: { hook: "useReducer", name: "Math.random" },
        },
        {
          messageId: "impurePassed",
          data: { hook: "useMemo", name: "crypto.randomUUID" },
        },
      ],
    },
  ].map((test) => ({ ...jsx, ...test })),
});
