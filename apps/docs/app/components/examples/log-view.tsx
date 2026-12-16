import { Button, LogView } from "@dxnter/ui";
import type { LogLevel, LogLine } from "@dxnter/ui";
import { iconPause, iconPlay } from "@dxnter/ui/icons";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";

// LogView's examples live here, not in its page: the live example lays out
// its button and log with StyleX, which compiles TypeScript modules and not
// MDX. Every line comes from its index alone, so the page renders the same
// on the server and in the browser.

const messages: ReadonlyArray<[LogLevel, string]> = [
  ["info", "Fetched 120 orders from the Northwind store"],
  ["debug", "Cache hit for customer 4242 in 3 ms"],
  ["info", "Wrote batch 18 to the orders table"],
  ["info", "Sent receipt for order #1042 to ana.lima@northwind.test"],
  ["warn", "Retrying the payments service after a 502, attempt 2 of 3"],
  ["debug", "Queue orders-main holds 14 jobs"],
  ["info", "Resized 6 product images for Harbor Street"],
  ["error", "Could not reach the shipping service: timed out after 30 s"],
  ["info", "Scheduled the weekly report for Monday at 06:00"],
  [
    "warn",
    "Order #1187 has an address the courier could not match; it is held for review until someone on the support team confirms the street and the postal code with the customer",
  ],
];

/** The line at `index`: a time 0.4 to 2.4 seconds after the one before. */
function lineAt(index: number): LogLine {
  // A fixed scramble of the index, so lines vary without a random source.
  const mix = (index * 2_654_435_761) % 4_294_967_296;
  const [level, message] = messages[mix % messages.length] ?? ["info", ""];
  const start = Date.UTC(2026, 2, 14, 9, 0, 0);
  return {
    time: new Date(start + index * 1400 + (mix % 1000)).toISOString(),
    level,
    message,
  };
}

export const linesOf = (count: number, from = 0): Array<LogLine> =>
  Array.from({ length: count }, (_, at) => lineAt(from + at));

/** Ten thousand lines of a nightly import. */
export const importLog = linesOf(10_000);

/**
 * A deploy's log that grows by a line every half second once started. It
 * follows the newest line; scroll up to pause it and see the count of new
 * lines on the button that jumps back.
 */
export function LiveLog() {
  const [lines, setLines] = useState(() => linesOf(30));
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = setInterval(() => {
      setLines((previous) => [...previous, lineAt(previous.length)]);
    }, 500);
    return () => clearInterval(timer);
  }, [running]);
  return (
    <div {...stylex.props(s.live)}>
      <Button
        size="sm"
        icon={running ? iconPause : iconPlay}
        onClick={() => setRunning(!running)}
        xstyle={s.start}
      >
        {running ? "Pause lines" : "Send lines"}
      </Button>
      <LogView
        lines={lines}
        label="Deploy log"
        follow
        locale="en-US"
        timeZone="UTC"
        xstyle={s.short}
      />
    </div>
  );
}

const s = stylex.create({
  live: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    width: "100%",
  },
  start: { alignSelf: "flex-start" },
  short: { height: 320 },
});
