import * as stylex from "@stylexjs/stylex";
import type { ReactNode } from "react";
import { matchRange, type Option, type OptionValue } from "./options.ts";
import { popup } from "./popup.ts";

/** A label with the part that matches the typed query in bold. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const range = query === "" ? null : matchRange(text, query);
  if (range === null) return text;
  const [start, end] = range;
  return (
    <>
      {text.slice(0, start)}
      <mark {...stylex.props(popup.match)}>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

/** An option's icon, label and description, as a popup row shows them. */
export function OptionContent<V extends OptionValue>({
  option,
  query = "",
  label,
}: {
  option: Option<V>;
  /** The typed text, to highlight where it matches. */
  query?: string;
  /** Replaces the label, as Select's item text does. */
  label?: ReactNode;
}) {
  return (
    <span {...stylex.props(popup.body)}>
      {option.icon != null && (
        <span {...stylex.props(popup.icon)}>{option.icon}</span>
      )}
      <span {...stylex.props(popup.text)}>
        <span {...stylex.props(popup.label)}>
          {label ?? <Highlight text={option.label} query={query} />}
        </span>
        {option.description != null && (
          <span
            {...stylex.props(
              popup.description,
              option.disabled && popup.descriptionDisabled,
            )}
          >
            {option.description}
          </span>
        )}
      </span>
    </span>
  );
}
