import {
  Button,
  Link,
  List,
  ListRow,
  NextAction,
  Pagination,
  Progress,
  StageStepper,
  usePagination,
} from "@dxnter/ui";
import type { Stage } from "@dxnter/ui";
import {
  iconCalendarDays,
  iconCircleCheck,
  iconCloud,
  iconListChecks,
  iconTriangleAlert,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Demo, Demos } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";

// Group 3: StageStepper, NextAction and Pagination. Every name is invented.

const order: Array<Stage> = [
  { id: "placed", label: "Placed", description: "Mar 3" },
  { id: "packed", label: "Packed", description: "Mar 4" },
  { id: "shipped", label: "Shipped", description: "Expected Mar 6" },
  { id: "out", label: "Out for delivery" },
  { id: "delivered", label: "Delivered" },
];

function StepperDemo() {
  const [current, setCurrent] = useState("packed");
  const at = order.findIndex((stage) => stage.id === current);
  const [setup, setSetup] = useState("team");
  const setupStages: Array<Stage> = [
    {
      id: "profile",
      label: "Create a workspace",
      description: "Name, icon and address",
    },
    {
      id: "team",
      label: "Invite your team",
      description: "Two seats left on the trial",
      content: (
        <div {...stylex.props(s.stack)}>
          <p {...stylex.props(s.small)}>
            Send invites by email, or copy a link anyone in your company can
            use.
          </p>
          <div>
            <Button size="sm" onClick={() => setSetup("import")}>
              Mark as done
            </Button>
          </div>
        </div>
      ),
    },
    {
      id: "import",
      label: "Import your projects",
      content: (
        <div>
          <Button size="sm" onClick={() => setSetup("alerts")}>
            Mark as done
          </Button>
        </div>
      ),
    },
    { id: "alerts", label: "Set up alerts", description: "Optional" },
  ];
  return (
    <Demos min={340}>
      <Demo title="An order, going back allowed" wide>
        <StageStepper
          stages={order}
          current={current}
          label="Order progress"
          onStageSelect={setCurrent}
        />
        <div {...stylex.props(s.row)}>
          <Button
            size="sm"
            variant="secondary"
            disabled={at <= 0}
            onClick={() => setCurrent(order[at - 1]?.id ?? current)}
          >
            Back
          </Button>
          <Button
            size="sm"
            disabled={at >= order.length - 1}
            onClick={() => setCurrent(order[at + 1]?.id ?? current)}
          >
            Advance
          </Button>
        </div>
      </Demo>
      <Demo title="Error, warning and skipped" wide>
        <StageStepper
          label="Import progress"
          current="map"
          stages={[
            { id: "upload", label: "Upload", status: "complete" },
            {
              id: "check",
              label: "Check columns",
              status: "warning",
              description: "2 renamed",
            },
            { id: "dupes", label: "Remove duplicates", status: "skipped" },
            {
              id: "map",
              label: "Map fields",
              status: "error",
              description: "Date column unreadable",
            },
            { id: "done", label: "Import" },
          ]}
        />
      </Demo>
      <Demo title="Small, and links through the router">
        <StageStepper
          size="sm"
          current="shipped"
          stages={order.map((stage) => ({
            ...stage,
            href: `/orders/1042/${stage.id}`,
          }))}
        />
      </Demo>
      <Demo title="Collapsed in a narrow container">
        <div {...stylex.props(s.narrow)}>
          <StageStepper
            stages={order}
            current={current}
            label="Order progress, narrow"
          />
        </div>
        <span {...stylex.props(s.small)}>
          The same stepper in a 340px box: one line and a segmented bar.
        </span>
      </Demo>
      <Demo title="Vertical, with the current stage's work">
        <StageStepper
          orientation="vertical"
          label="Workspace setup"
          stages={setupStages}
          current={setup}
          onStageSelect={setSetup}
        />
        <div>
          <Button size="sm" variant="ghost" onClick={() => setSetup("team")}>
            Start over
          </Button>
        </div>
      </Demo>
    </Demos>
  );
}

function NextActionDemo() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <Demos min={360}>
      <Demo title="The one thing to do now" wide>
        <NextAction
          level={2}
          eyebrow="Step 2 of 4"
          title="Invite your team"
          description="Projects are easier to share once everyone has an account."
          icon={iconListChecks}
          primaryAction={<Button>Open checklist</Button>}
          secondaryAction={<Button variant="ghost">Remind me later</Button>}
        >
          <Progress value={50} label="Workspace setup" showValue size="sm" />
        </NextAction>
      </Demo>
      <Demo title="A suggestion, dismissible">
        {dismissed ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setDismissed(false)}
          >
            Show it again
          </Button>
        ) : (
          <NextAction
            tone="neutral"
            icon={iconCalendarDays}
            title="Add a release calendar"
            description="See what ships each week across every project."
            primaryAction={
              <Button variant="secondary" size="sm">
                Add calendar
              </Button>
            }
            onDismiss={() => setDismissed(true)}
          />
        )}
      </Demo>
      <Demo title="Statuses">
        <NextAction
          tone="warning"
          icon={iconCloud}
          eyebrow="Due Friday"
          title="Storage is 92% full"
          description="Photos stop syncing at 100%."
          primaryAction={<Button size="sm">Free up space</Button>}
        />
        <NextAction
          tone="danger"
          icon={iconTriangleAlert}
          title="Could not finish the last sync"
          description="Three projects have changes that are not saved."
          primaryAction={
            <Button size="sm" variant="danger">
              Retry sync
            </Button>
          }
          secondaryAction={
            <Link href="/help/sync" variant="standalone" size="sm">
              Why?
            </Link>
          }
        />
        <NextAction
          tone="success"
          icon={iconCircleCheck}
          title="Everyone has joined"
          primaryAction={
            <Button size="sm" variant="secondary">
              Share the plan
            </Button>
          }
        />
      </Demo>
      <Demo title="No icon, in a narrow container">
        <div {...stylex.props(s.narrow)}>
          <NextAction
            icon={false}
            title="Confirm the delivery window"
            description="The courier needs it by Thursday."
            primaryAction={<Button size="sm">Confirm</Button>}
            secondaryAction={
              <Button size="sm" variant="ghost">
                Later
              </Button>
            }
            onDismiss={() => {}}
          />
        </div>
      </Demo>
    </Demos>
  );
}

const plants = [
  "Basil",
  "Beetroot",
  "Borage",
  "Broad bean",
  "Calendula",
  "Carrot",
  "Chard",
  "Chervil",
  "Chicory",
  "Chili",
  "Chive",
  "Coriander",
  "Cucumber",
  "Dill",
  "Endive",
  "Fennel",
  "Garlic",
  "Kale",
  "Kohlrabi",
  "Leek",
  "Lettuce",
  "Lovage",
  "Marjoram",
  "Mint",
  "Mizuna",
  "Nasturtium",
  "Onion",
  "Oregano",
  "Pak choi",
  "Parsley",
  "Parsnip",
  "Pea",
  "Potato",
  "Pumpkin",
  "Radish",
  "Rocket",
  "Rosemary",
  "Runner bean",
  "Sage",
  "Shallot",
  "Sorrel",
  "Spinach",
  "Squash",
  "Strawberry",
  "Sweetcorn",
  "Tarragon",
  "Thyme",
  "Tomato",
  "Turnip",
  "Zucchini",
].flatMap((name, i) => [name, `${name} (${["early", "late"][i % 2]})`]);

function PaginationDemo() {
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const paging = usePagination({
    count: plants.length,
    pageSize,
    page,
    onPageChange: setPage,
  });
  const [cursor, setCursor] = useState(0);
  return (
    <Demos min={360}>
      <Demo title="Numbers, summary and page size, over a list" wide>
        <List aria-label="Plants">
          {paging.slice(plants).map((name) => (
            <ListRow key={name} title={name} />
          ))}
        </List>
        <Pagination
          labels={{ nav: "Plant pages" }}
          count={plants.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
          showSummary
          pageSizeOptions={[10, 25, 50]}
          onPageSizeChange={setPageSize}
        />
      </Demo>
      <Demo title="Many pages, and links">
        <Pagination
          labels={{ nav: "Catalog pages" }}
          count={4820}
          pageSize={20}
          defaultPage={117}
          getPageHref={(p) => `/plants?page=${p}`}
        />
        <Pagination
          labels={{ nav: "Catalog pages, small" }}
          count={4820}
          pageSize={20}
          defaultPage={117}
          siblings={2}
          boundaries={2}
          size="sm"
        />
      </Demo>
      <Demo title="Compact and cursor">
        <Pagination
          labels={{ nav: "Batch pages" }}
          variant="compact"
          count={312}
          pageSize={20}
          defaultPage={3}
        />
        <div {...stylex.props(s.row)}>
          <span {...stylex.props(s.small)}>Batch {cursor + 1}</span>
          <Pagination
            labels={{ nav: "Batches" }}
            variant="cursor"
            hasPrevious={cursor > 0}
            hasNext={cursor < 3}
            onPrevious={() => setCursor((c) => c - 1)}
            onNext={() => setCursor((c) => c + 1)}
            xstyle={s.grow}
          />
        </div>
      </Demo>
      <Demo title="In a narrow container, and one page">
        <div {...stylex.props(s.narrow)}>
          <Pagination
            labels={{ nav: "Narrow pages" }}
            count={312}
            pageSize={20}
            defaultPage={5}
            showSummary
          />
        </div>
        <Pagination
          labels={{ nav: "Single page" }}
          count={8}
          pageSize={20}
          showSummary
        />
      </Demo>
    </Demos>
  );
}

export const flow: ReadonlyArray<ReviewEntry> = [
  {
    id: "stage-stepper",
    title: "Stage stepper",
    note: "Where a piece of work is in a fixed sequence. Each stage says its status in words, the current one is marked as the current step, and a horizontal stepper turns into one line in a container under 480px.",
    tryList: [
      "Click a completed stage, or Back and Advance: upcoming stages cannot be chosen.",
      "Vertical: Mark as done moves to the next stage and shows its work.",
      "Tab through: only stages you can go back to are focusable.",
    ],
    render: () => <StepperDemo />,
  },
  {
    id: "next-action",
    title: "Next action",
    note: "The one thing to do next, set apart at the top of a page: a region named by its title, with the action beside the text, or under it in a narrow container. It does not announce itself.",
    tryList: [
      "Dismiss the suggestion, then bring it back.",
      "In the landmarks list of a screen reader, each banner is a region named by its title.",
    ],
    render: () => <NextActionDemo />,
  },
  {
    id: "pagination",
    title: "Pagination",
    note: "Numbered, compact or by cursor, as buttons or links. The row of numbers keeps the same number of slots, so nothing jumps, and an ellipsis never hides a single page. Previous and Next stay focusable at the ends.",
    tryList: [
      "Page forward with the keyboard to the last page: focus stays on Next, now marked disabled.",
      "Change rows per page: it goes back to page 1.",
      "Links go through the router; Cmd-click opens a real tab.",
    ],
    render: () => <PaginationDemo />,
  },
];

const s = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 },
  stack: { display: "flex", flexDirection: "column", gap: 8 },
  grow: { flexGrow: 1 },
  small: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
  narrow: {
    maxWidth: 340,
    padding: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.strokeDefault,
  },
});
