import {
  Button,
  Chip,
  ChipGroup,
  ChipList,
  Input,
  LinkChip,
  Menu,
  MenuChip,
  MenuRadioGroup,
  MenuRadioItem,
  RemovableChip,
  Skeleton,
} from "@dxnter/ui";
import type { Option } from "@dxnter/ui";
import {
  iconArrowUpDown,
  iconCalendar,
  iconHistory,
  iconStar,
  iconTag,
} from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useRef, useState } from "react";

import { Section } from "../workbench.tsx";
import { labels, sorts } from "./fixtures.tsx";
import { Demo, Fields, Rules, Themes } from "./frame.tsx";

// Link, removable and menu chips, and a row of chips that scrolls. Every
// value here is invented (see fixtures.tsx).

const topics = [
  "Architecture",
  "Botany",
  "Ceramics",
  "Cartography",
  "Typography",
  "Astronomy",
  "Weaving",
  "Glasswork",
  "Printmaking",
  "Bookbinding",
  "Letterpress",
  "Woodcut",
];

const decades: Array<Option> = [
  { value: "any", label: "Any year" },
  { value: "2020s", label: "2020s" },
  { value: "2010s", label: "2010s" },
  { value: "2000s", label: "2000s" },
  { value: "1990s", label: "1990s" },
];

const stateOptions: Array<Option> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

const firstSearches = [
  "failed exports",
  "owner:mara",
  "a very long search that runs past the width of the line",
  "audit trail",
];

export function ChipSections() {
  return (
    <>
      <Section
        title="Link, removable and menu chips"
        note="Three more chips on the same pill. A link chip goes somewhere. A removable chip is a value someone added, with a remove button named after it; Delete or Backspace removes it too, and focus moves to the chip that takes its place. A menu chip is a filter whose options sit in a Menu, and reads as set once it holds anything other than its default."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="Links, one current">
              <ChipList label="Topics">
                {topics.slice(0, 5).map((topic, i) => (
                  <LinkChip
                    key={topic}
                    href={`#topic-${topic.toLowerCase()}`}
                    current={i === 1}
                  >
                    {topic}
                  </LinkChip>
                ))}
                <LinkChip href="#saved" icon={iconStar}>
                  Saved
                </LinkChip>
              </ChipList>
            </Demo>
            <Demo title="Removable, the label runs it again">
              <RecentSearches />
            </Demo>
            <Fields>
              <Demo title="Removable, small, one disabled">
                <AppliedLabels />
              </Demo>
              <Demo title="Loading">
                <div {...stylex.props(s.row)} aria-busy="true">
                  {[72, 96, 64, 88].map((width) => (
                    <Skeleton
                      key={width}
                      shape="pill"
                      width={width}
                      xstyle={s.chipSkeleton}
                    />
                  ))}
                </div>
              </Demo>
            </Fields>
            <Demo title="Menu chips: default, set, label shown, disabled">
              <div {...stylex.props(s.row)}>
                <MenuFilter
                  label="Sort"
                  icon={iconArrowUpDown}
                  options={sorts}
                  initial="updated"
                />
                <MenuFilter
                  label="Year"
                  icon={iconCalendar}
                  options={decades}
                  initial="1990s"
                  defaultValue="any"
                />
                <MenuFilter
                  label="State"
                  options={stateOptions}
                  initial="open"
                  defaultValue="all"
                  showLabel
                />
                <MenuChip label="Owner" value="Anyone" disabled />
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "A chip that goes somewhere is a link chip; one that filters in place is a toggle chip in a ChipGroup.",
            "Removable chips are values someone added. Name them by their value; the remove button reads Remove and the value.",
            "Put link and removable chips in a ChipList, so they are a list and focus survives a removal.",
            "A menu chip shows its value, not its name, once set. Its default reads as unset, so a filtered view is plain at a glance.",
          ]}
        />
      </Section>

      <Section
        title="Scrolling chips"
        note="A ChipGroup or ChipList with overflow scroll stays in one line. Each end fades only while there is more beyond it. A mouse drags the row, and letting go after a drag does not press a chip; touch scrolls natively. The chosen chip is kept in view when the row opens and whenever the choice changes, centered if it was hidden or under a fade, at once with reduced motion."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Demo title="One chosen, followed as it changes">
              <TopicRow />
            </Demo>
            <Demo title="Links, opening with the current one in view">
              <ChipList label="All topics" overflow="scroll" size="sm">
                {topics.map((topic, i) => (
                  <LinkChip
                    key={topic}
                    href={`#all-${topic.toLowerCase()}`}
                    current={i === 9}
                  >
                    {topic}
                  </LinkChip>
                ))}
              </ChipList>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Scroll a row when wrapping would push the content below it down by more than a line.",
            "Let the row run to the screen's edge on a phone, so the fade sits at the edge of the glass.",
            "Never hide the only way to a choice behind the scroll: keep the chosen chip, and All, in view.",
          ]}
        />
      </Section>
    </>
  );
}

function RecentSearches() {
  const [searches, setSearches] = useState(firstSearches);
  const [ran, setRan] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  return (
    <div {...stylex.props(s.recent)}>
      <Input
        ref={field}
        aria-label="Search"
        placeholder="Search"
        xstyle={s.field}
      />
      {searches.length > 0 ? (
        <ChipList label="Recent searches" finalFocus={field}>
          {searches.map((search) => (
            <RemovableChip
              key={search}
              icon={iconHistory}
              onClick={() => setRan(search)}
              onRemove={() =>
                setSearches((all) => all.filter((entry) => entry !== search))
              }
            >
              {search}
            </RemovableChip>
          ))}
        </ChipList>
      ) : (
        <div {...stylex.props(s.row)}>
          <span {...stylex.props(s.hint)}>No recent searches.</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSearches(firstSearches)}
          >
            Restore
          </Button>
        </div>
      )}
      <span {...stylex.props(s.hint)} aria-live="polite">
        {ran === null ? "Press a search to run it again." : `Ran “${ran}”.`}
      </span>
    </div>
  );
}

const labelName = (value: string) =>
  labels.find((label) => label.value === value)?.label ?? value;

function AppliedLabels() {
  const [applied, setApplied] = useState(["bug", "design", "urgent"]);
  return (
    <ChipList label="Applied labels" size="sm">
      {applied.map((value) => (
        <RemovableChip
          key={value}
          icon={iconTag}
          onRemove={() =>
            setApplied((all) => all.filter((entry) => entry !== value))
          }
        >
          {labelName(value)}
        </RemovableChip>
      ))}
      <RemovableChip icon={iconTag} disabled onRemove={() => {}}>
        Blocked
      </RemovableChip>
    </ChipList>
  );
}

function MenuFilter({
  label,
  icon,
  options,
  initial,
  defaultValue = options[0]?.value ?? "",
  showLabel = false,
}: {
  label: string;
  icon?: typeof iconCalendar;
  options: ReadonlyArray<Option>;
  initial: string;
  defaultValue?: string;
  showLabel?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const chosen = options.find((option) => option.value === value);
  return (
    <Menu
      trigger={
        <MenuChip
          label={label}
          value={chosen?.label}
          active={value !== defaultValue}
          showLabel={showLabel}
          {...(icon === undefined ? {} : { icon })}
        />
      }
    >
      <MenuRadioGroup
        label={label}
        value={value}
        onValueChange={(next) => setValue(String(next))}
      >
        {options.map((option) => (
          <MenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Menu>
  );
}

function TopicRow() {
  const [topic, setTopic] = useState("Glasswork");
  return (
    <div {...stylex.props(s.stack, s.tight)}>
      <ChipGroup
        label="Topic"
        overflow="scroll"
        required
        value={topic}
        onValueChange={(value) => value && setTopic(value)}
      >
        {topics.map((name) => (
          <Chip key={name} value={name}>
            {name}
          </Chip>
        ))}
      </ChipGroup>
      <div {...stylex.props(s.row)}>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setTopic(topics[0] ?? "")}
        >
          Choose the first
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setTopic(topics.at(-1) ?? "")}
        >
          Choose the last
        </Button>
      </div>
    </div>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20, minWidth: 0 },
  tight: { gap: 8 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  recent: { display: "flex", flexDirection: "column", gap: 12, minWidth: 0 },
  field: { maxWidth: 320 },
  // A small chip's height: 28px, or 36px to a touch.
  chipSkeleton: {
    height: { default: 28, "@media (pointer: coarse)": 36 },
  },
  hint: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
