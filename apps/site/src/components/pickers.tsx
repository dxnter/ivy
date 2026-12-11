import {
  Autocomplete,
  Combobox,
  Field,
  Icon,
  optionIcon,
  Select,
  useAsyncOptions,
} from "@dxnter/ui";
import type { ControlSize, Option } from "@dxnter/ui";
import { iconSearch } from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Section } from "../workbench.tsx";
import {
  labels,
  people,
  projects,
  recentSearches,
  regions,
  searchPeople,
  sorts,
  statuses,
  years,
  zones,
} from "./fixtures.tsx";
import { Demo, Fields, Rules, Themes } from "./frame.tsx";

// Select, Combobox and Autocomplete in their variants and states. Every name
// and record here is invented (see fixtures.tsx).

const sizes: ReadonlyArray<ControlSize> = ["sm", "md", "lg"];

export function PickerSections() {
  return (
    <>
      <Section
        title="Select"
        note="One choice, or several, from a list short enough to scroll. Options can carry an icon, a second line and a disabled state, and sit in labeled groups. Long lists show scroll arrows."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Fields>
              <Field label="Region">
                <Select items={regions} placeholder="Choose a region" />
              </Field>
              <Field
                label="Status"
                description="Paused is set by the scheduler."
              >
                <Select items={statuses} defaultValue="healthy" />
              </Field>
              <Field label="Time zone">
                <Select items={zones} defaultValue="lon" />
              </Field>
              <Field label="Regions to watch">
                <Select
                  multiple
                  items={regions}
                  defaultValue={["north", "east"]}
                  placeholder="Choose regions"
                />
              </Field>
              <Field label="Year">
                <Select items={years} defaultValue="2026" />
              </Field>
              <Field
                label="Sort projects by"
                error="Choose how to sort before saving."
              >
                <Select items={sorts} placeholder="Choose a sort" />
              </Field>
              <Field label="Billing region" disabled>
                <Select items={regions} defaultValue="north" />
              </Field>
              <Field
                label="Data region"
                description="Fixed when the account was created."
              >
                <Select items={regions} defaultValue="west" readOnly />
              </Field>
            </Fields>
            <Demo title="Sizes">
              <div {...stylex.props(s.row)}>
                {sizes.map((size) => (
                  <div key={size} {...stylex.props(s.sized)}>
                    <Select
                      size={size}
                      items={sorts}
                      defaultValue="updated"
                      aria-label={`Sort, ${size}`}
                    />
                  </div>
                ))}
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Use radios instead when there are five options or fewer and space allows.",
            "Use a combobox once the list is long enough that people would rather type than scroll.",
            "Placeholder says what to choose, not a default the person might miss.",
          ]}
        />
      </Section>

      <Section
        title="Combobox"
        note="Type to filter, then pick: the value is always one of the options. Matching ignores case and accents and reaches keywords, so EST finds New York and zurich finds Zürich. Arrow keys move, Enter picks the highlighted match, Escape closes."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Fields>
              <Demo title="Single">
                <Field label="Owner" description="Type a name or a team.">
                  <Combobox items={people} placeholder="Find a person" />
                </Field>
              </Demo>
              <Demo title="Grouped, with keywords">
                <Field label="Time zone">
                  <Combobox items={zones} placeholder="City or abbreviation" />
                </Field>
              </Demo>
              <Demo title="Multiple">
                <Field label="Reviewers">
                  <Combobox
                    multiple
                    items={people}
                    defaultValue={["mara", "kofi"]}
                    placeholder="Add reviewers"
                  />
                </Field>
              </Demo>
              <CreatableDemo />
              <AsyncDemo />
              <Demo title="Search in the popup">
                <Field label="Assignee">
                  <Combobox
                    searchInPopup
                    items={people}
                    placeholder="Unassigned"
                    searchPlaceholder="Find a person"
                  />
                </Field>
              </Demo>
              <Demo title="Leading icon, no clear">
                <Field label="Project">
                  <Combobox
                    items={projects}
                    leading={<Icon icon={iconSearch} />}
                    clearable={false}
                    placeholder="Find a project"
                  />
                </Field>
              </Demo>
              <Demo title="Custom rows">
                <Field label="Status">
                  <Combobox
                    items={statuses}
                    defaultValue="degraded"
                    renderOption={(option, state) => (
                      <span {...stylex.props(s.custom)}>
                        {optionIcon(option.icon)}
                        <span>{option.label}</span>
                        {state.selected && (
                          <span {...stylex.props(s.current)}>current</span>
                        )}
                      </span>
                    )}
                  />
                </Field>
              </Demo>
              <Demo title="Invalid">
                <Field
                  label="Region"
                  error="Choose the region the data lives in."
                >
                  <Combobox items={regions} placeholder="Find a region" />
                </Field>
              </Demo>
              <Demo title="Disabled and read-only">
                <div {...stylex.props(s.stack)}>
                  <Field label="Billing owner" disabled>
                    <Combobox items={people} defaultValue="ruth" />
                  </Field>
                  <Field label="Created by">
                    <Combobox items={people} defaultValue="theo" readOnly />
                  </Field>
                </div>
              </Demo>
            </Fields>
            <Demo title="Sizes">
              <div {...stylex.props(s.row)}>
                {sizes.map((size) => (
                  <div key={size} {...stylex.props(s.sized)}>
                    <Combobox
                      size={size}
                      items={people}
                      placeholder={`Owner, ${size}`}
                      aria-label={`Owner, ${size}`}
                    />
                  </div>
                ))}
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Use a combobox when the answer must be one of the options and the list is long; use a select when it is short.",
            "Give options keywords for what people actually type: abbreviations, old names, team names.",
            "Offer to add a new option only where adding is cheap and expected, such as labels.",
            "Search on the server with useAsyncOptions once the list is too large to send to the page.",
          ]}
        />
      </Section>

      <Section
        title="Autocomplete"
        note="Free text with suggestions: take one, or keep typing your own. With inline completion, moving through the suggestions with the arrow keys writes each one into the field, so the field always shows what Enter would keep."
      >
        <Themes>
          <div {...stylex.props(s.stack)}>
            <Fields>
              <SearchDemo />
              <GoToDemo />
              <Demo title="Inline completion">
                <Field label="City" description="Use the arrow keys.">
                  <Autocomplete
                    items={zones}
                    mode="both"
                    placeholder="Start typing a city"
                  />
                </Field>
              </Demo>
              <AsyncAutocompleteDemo />
              <Demo title="Plain strings">
                <Field
                  label="Job title"
                  description="Pick a common one or write your own."
                >
                  <Autocomplete
                    items={[
                      "Designer",
                      "Engineer",
                      "Analyst",
                      "Support lead",
                      "Product manager",
                    ]}
                    placeholder="e.g. Designer"
                  />
                </Field>
              </Demo>
            </Fields>
            <Demo title="Sizes">
              <div {...stylex.props(s.row)}>
                {sizes.map((size) => (
                  <div key={size} {...stylex.props(s.sized)}>
                    <Autocomplete
                      size={size}
                      items={projects}
                      leading={<Icon icon={iconSearch} />}
                      placeholder={`Search, ${size}`}
                      aria-label={`Search, ${size}`}
                    />
                  </div>
                ))}
              </div>
            </Demo>
          </div>
        </Themes>
        <Rules
          rules={[
            "Use an autocomplete when any text is a valid answer; when it is not, use a combobox.",
            "Suggest what people are likely to want: recent searches, common answers, close matches.",
          ]}
        />
      </Section>
    </>
  );
}

function CreatableDemo() {
  const [items, setItems] = useState<Array<Option>>(labels);
  return (
    <Demo title="Multiple, add new">
      <Field
        label="Labels"
        description="Type a new label and press Enter to add it."
      >
        <Combobox
          multiple
          items={items}
          defaultValue={["bug"]}
          placeholder="Add labels"
          onCreate={(label) => {
            const option = {
              value: label.toLowerCase().replaceAll(/\s+/g, "-"),
              label,
            };
            setItems((list) => [...list, option]);
            return option;
          }}
        />
      </Field>
    </Demo>
  );
}

function AsyncDemo() {
  const search = useAsyncOptions(searchPeople, {
    initialItems: people.slice(0, 3),
    minLength: 1,
  });
  return (
    <Demo title="Server search">
      <Field
        label="Approver"
        description={
          'Waits a moment like a server. Type "offline" to see a failure.'
        }
      >
        <Combobox
          items={search.items}
          filter={null}
          loading={search.loading}
          status={search.error ? "Couldn't load people. Try again." : null}
          onInputValueChange={search.search}
          placeholder="Search the directory"
        />
      </Field>
    </Demo>
  );
}

function SearchDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Demo title="Search with suggestions">
      <Field
        label="Search"
        description={
          picked ? `Opened ${picked}.` : "Recent searches and projects."
        }
      >
        <Autocomplete
          items={recentSearches}
          leading={<Icon icon={iconSearch} />}
          openOnInputClick
          placeholder="Search projects"
          onSelect={(option) => setPicked(option.label)}
        />
      </Field>
    </Demo>
  );
}

function GoToDemo() {
  const [query, setQuery] = useState("");
  const [went, setWent] = useState<string | null>(null);
  const typed = query.trim();
  const items = typed
    ? [
        { label: "Projects", items: projects.slice(0, 3) },
        { label: "People", items: people.slice(0, 2) },
        { value: "search", label: `Search for “${typed}”` },
      ]
    : [];
  return (
    <Demo title="Rows that go somewhere">
      <form
        {...stylex.props(s.form)}
        onSubmit={(event) => {
          event.preventDefault();
          setWent(`Searched for “${typed}”.`);
        }}
      >
        <Field
          label="Go to"
          description={
            went ??
            "Picking a row keeps what you typed; Enter with none highlighted searches."
          }
        >
          <Autocomplete
            items={items}
            filter={null}
            value={query}
            onValueChange={setQuery}
            fillOnSelect={false}
            type="search"
            enterKeyHint="search"
            leading={<Icon icon={iconSearch} />}
            placeholder="Projects and people"
            onSelect={(option) =>
              setWent(
                option.value === "search"
                  ? `Searched for “${typed}”.`
                  : `Opened ${option.label}.`,
              )
            }
          />
        </Field>
      </form>
    </Demo>
  );
}

function AsyncAutocompleteDemo() {
  const search = useAsyncOptions(searchPeople);
  return (
    <Demo title="Server suggestions">
      <Field label="Mention">
        <Autocomplete
          items={search.items}
          filter={null}
          loading={search.loading}
          status={search.error ? "Couldn't load people." : null}
          emptyMessage={search.query === "" ? null : "No one by that name."}
          onValueChange={search.search}
          placeholder="Type a name"
        />
      </Field>
    </Demo>
  );
}

const s = stylex.create({
  stack: { display: "flex", flexDirection: "column", gap: 20 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 },
  sized: { width: 200 },
  form: { display: "contents" },
  custom: { display: "flex", alignItems: "center", gap: 8 },
  current: {
    marginInlineStart: "auto",
    fontSize: text.captionSize,
    color: color.textMuted,
  },
});
