import {
  Avatar,
  Badge,
  Button,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  formatShortcut,
  IconButton,
  List,
  ListRow,
  Masked,
  MetricCard,
  PrivacyProvider,
  PrivacyToggle,
  SplitView,
  useMasked,
  usePrivacy,
  useSplitView,
} from "@dxnter/ui";
import {
  iconArchive,
  iconFileText,
  iconFolder,
  iconInbox,
  iconPanelLeft,
  iconReceipt,
  iconWallet,
} from "@dxnter/ui/icons";
import { color, radius, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";

import { Demo, Demos } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";

// Group 5: SplitView and masked values. Every name and amount is invented.

interface Message {
  id: string;
  from: string;
  subject: string;
  preview: string;
  when: string;
  unread?: boolean;
  body: Array<string>;
}

const messages: Array<Message> = [
  {
    id: "m1",
    from: "Ines Varga",
    subject: "Offsite agenda, second draft",
    preview: "Moved the planning session to the morning so…",
    when: "9:41",
    unread: true,
    body: [
      "Moved the planning session to the morning so the afternoon stays free for the workshop.",
      "Lunch is booked for twelve. Tell me by Thursday if anyone else is coming.",
    ],
  },
  {
    id: "m2",
    from: "Kofi Asante",
    subject: "Search index rebuild finished",
    preview: "The rebuild took 41 minutes, down from…",
    when: "8:15",
    body: [
      "The rebuild took 41 minutes, down from just over two hours last month.",
      "Nothing to do on your side. Results should look the same.",
    ],
  },
  {
    id: "m3",
    from: "Mara Quill",
    subject: "Pricing page copy",
    preview: "Three small edits to the second section…",
    when: "Yesterday",
    unread: true,
    body: [
      "Three small edits to the second section, all in the comparison table.",
      "Happy to pair on it tomorrow if that is easier than comments.",
    ],
  },
  {
    id: "m4",
    from: "Theo Brandt",
    subject: "Retiring the old login page",
    preview: "Traffic to the old page is under one percent…",
    when: "Mon",
    body: [
      "Traffic to the old page is under one percent, so I would like to remove it next week.",
    ],
  },
  {
    id: "m5",
    from: "Lena Ostrova",
    subject: "Design tokens review",
    preview: "Left notes on the spacing scale and two…",
    when: "Mon",
    body: ["Left notes on the spacing scale and two of the text sizes."],
  },
  {
    id: "m6",
    from: "Pim de Wit",
    subject: "Quarterly report numbers",
    preview: "Final numbers are in the shared folder…",
    when: "Fri",
    body: ["Final numbers are in the shared folder. Ping me with questions."],
  },
];

function ShowListButton() {
  const split = useSplitView();
  if (split.stacked || !split.collapsed) {
    return null;
  }
  return (
    <IconButton
      label="Show messages"
      icon={iconPanelLeft}
      size="sm"
      onClick={() => split.setCollapsed(false)}
    />
  );
}

function MessageDetail({ message }: { message: Message | undefined }) {
  if (!message) {
    return (
      <div {...stylex.props(s.emptyPane)}>
        <ShowListButton />
        <EmptyState
          size="sm"
          icon={iconInbox}
          title="No message open"
          titleAs="p"
          description="Choose a message to read it here."
        />
      </div>
    );
  }
  return (
    <article {...stylex.props(s.reading)}>
      <div {...stylex.props(s.readingHead)}>
        <ShowListButton />
        <h3 {...stylex.props(s.subject)}>{message.subject}</h3>
      </div>
      <div {...stylex.props(s.sender)}>
        <Avatar name={message.from} size={32} />
        <div>
          <div {...stylex.props(s.from)}>{message.from}</div>
          <div {...stylex.props(s.small)}>{message.when}</div>
        </div>
      </div>
      {message.body.map((paragraph) => (
        <p key={paragraph} {...stylex.props(s.paragraph)}>
          {paragraph}
        </p>
      ))}
      <div {...stylex.props(s.row)}>
        <Button size="sm">Reply</Button>
        <Button size="sm" variant="ghost" icon={iconArchive}>
          Archive
        </Button>
      </div>
    </article>
  );
}

function Inbox({
  name,
  start,
  narrow = false,
  storageKey,
}: {
  name: string;
  start?: string;
  narrow?: boolean;
  storageKey?: string;
}) {
  const [open, setOpen] = useState<string | null>(start ?? null);
  const message = messages.find((m) => m.id === open);
  return (
    <div {...stylex.props(s.frame, narrow && s.narrowFrame)}>
      <SplitView
        listLabel={`${name} messages`}
        detailLabel={`${name} message`}
        resizeLabel={`Resize ${name.toLowerCase()} messages`}
        collapsible
        {...(storageKey ? { storageKey } : {})}
        detailOpen={open !== null}
        onBack={() => setOpen(null)}
        backLabel="Inbox"
        list={
          <List aria-label={`${name} inbox`} xstyle={s.list}>
            {messages.map((m) => (
              <ListRow
                key={m.id}
                current={m.id === open}
                onPress={() => setOpen(m.id)}
                title={m.from}
                badges={
                  m.unread ? (
                    <Badge size="sm" tone="accent" dot>
                      New
                    </Badge>
                  ) : undefined
                }
                description={m.subject}
                meta={m.when}
              />
            ))}
          </List>
        }
        detail={<MessageDetail message={message} />}
      />
    </div>
  );
}

const files = [
  { id: "f1", name: "Brand guidelines", kind: "Folder", icon: iconFolder },
  {
    id: "f2",
    name: "Launch plan.pdf",
    kind: "PDF, 2.4 MB",
    icon: iconFileText,
  },
  { id: "f3", name: "Invoices", kind: "Folder", icon: iconReceipt },
];

function FilesOnTheEnd() {
  const [open, setOpen] = useState<string | null>("f2");
  const file = files.find((f) => f.id === open);
  return (
    <div {...stylex.props(s.frame, s.shortFrame)}>
      <SplitView
        hideDetailWhenClosed
        side="end"
        resizable={false}
        defaultSize={260}
        listLabel="Files"
        detailLabel="File preview"
        detailOpen={open !== null}
        onBack={() => setOpen(null)}
        backLabel="Files"
        list={
          <List aria-label="Files list" xstyle={s.list}>
            {files.map((f) => (
              <ListRow
                key={f.id}
                icon={f.icon}
                current={f.id === open}
                onPress={() => setOpen(f.id)}
                title={f.name}
                description={f.kind}
              />
            ))}
          </List>
        }
        detail={
          <div {...stylex.props(s.reading)}>
            <h3 {...stylex.props(s.subject)}>{file?.name}</h3>
            <p {...stylex.props(s.small)}>{file?.kind}</p>
            <Button size="sm" onClick={() => setOpen(null)}>
              Close preview
            </Button>
          </div>
        }
      />
    </div>
  );
}

function SplitDemo() {
  return (
    <Demos min={360}>
      <Demo title="Resizable and collapsible, remembered" wide>
        <Inbox name="Team" start="m1" storageKey="ivy-review-split" />
      </Demo>
      <Demo title="Close the preview for a full-width list" wide>
        <FilesOnTheEnd />
      </Demo>
      <Demo title="Stacked in a narrow container">
        <Inbox name="Narrow" narrow />
      </Demo>
    </Demos>
  );
}

// Masked values.

function Transactions() {
  const rows = [
    { id: "t1", what: "Studio rent", amount: "−$1,850.00", tone: "out" },
    { id: "t2", what: "Client payment", amount: "+$4,200.00", tone: "in" },
    { id: "t3", what: "Software", amount: "−$64.00", tone: "out" },
  ] as const;
  return (
    <ul {...stylex.props(s.ledger)}>
      {rows.map((row) => (
        <li key={row.id} {...stylex.props(s.ledgerRow)}>
          <span>{row.what}</span>
          <span
            {...stylex.props(
              s.amount,
              row.tone === "in" ? s.amountIn : s.amountOut,
            )}
          >
            <Masked>{row.amount}</Masked>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Metrics() {
  const { hidden } = usePrivacy();
  return (
    <div {...stylex.props(s.metrics)}>
      <MetricCard
        label="Balance"
        icon={iconWallet}
        value={<Masked>$24,318.40</Masked>}
        {...(hidden
          ? {}
          : { change: { label: "+$1,204", direction: "up" as const } })}
        note="Across three accounts"
      />
      <MetricCard
        label="Spent this month"
        icon={iconReceipt}
        value={<Masked>$3,912.75</Masked>}
        tone="warning"
        note={
          <>
            Budget <Masked>$3,500</Masked>
          </>
        }
      />
    </div>
  );
}

function TitleLine() {
  const total = useMasked("$24,318.40");
  return (
    <p {...stylex.props(s.small)}>
      Text for a tooltip or the tab title, from <code>useMasked</code>:{" "}
      <strong>{`Balance ${total}`}</strong>
    </p>
  );
}

function MaskedDemo() {
  const shortcut = "$mod+shift+H";
  return (
    <PrivacyProvider shortcut={shortcut}>
      <Demos min={320}>
        <Demo title="Hide every value at once" wide>
          <div {...stylex.props(s.row)}>
            <PrivacyToggle shortcut={shortcut} variant="secondary" />
            <span {...stylex.props(s.small)}>
              Or press {formatShortcut(shortcut).join(" ")}
            </span>
          </div>
          <Metrics />
          <TitleLine />
        </Demo>
        <Demo title="Signs and colors hide too">
          <Transactions />
        </Demo>
        <Demo title="In a description list, one always shown">
          <DescriptionList>
            <DescriptionItem label="Account">
              <Masked>NL91 ABNA 0417 1643 00</Masked>
            </DescriptionItem>
            <DescriptionItem label="Holder">Northwind Studio</DescriptionItem>
            <DescriptionItem label="Opened">
              <Masked hidden={false}>March 2021</Masked>
            </DescriptionItem>
          </DescriptionList>
        </Demo>
      </Demos>
    </PrivacyProvider>
  );
}

export const split: ReadonlyArray<ReviewEntry> = [
  {
    id: "split-view",
    title: "Split view",
    note: "A list beside the detail of what is chosen in it, with a window splitter between them. Below 640px of container width the panes stack: the list, then the detail with a way back. The width and folding can be remembered.",
    tryList: [
      "Drag the splitter, or Tab to it and use the arrow keys (Shift for bigger steps), Home and End.",
      "Enter folds the list away; the button in the detail's header or Enter again brings it back. Dragging far left folds it too.",
      "Double-click the splitter to reset its width.",
      "In the narrow one: open a message, focus moves into it; Inbox goes back to the same row, scrolled where it was.",
    ],
    phoneHeight: 760,
    render: () => <SplitDemo />,
  },
  {
    id: "masked",
    title: "Masked values",
    note: "Sensitive values replaced, not blurred, while values are hidden: the real ones leave the page, so they cannot be read from the DOM, copied or spoken. Every value shows the same six dots in a quiet color, so length, sign and tone give nothing away.",
    tryList: [
      "Press the eye, or ⌘⇧H / Ctrl+Shift+H. The eye's pressed state says values are hidden.",
      "With values hidden, use the browser's Find for 24,318: nothing matches.",
      "A screen reader reads each hidden value as “Hidden”.",
    ],
    render: () => <MaskedDemo />,
  },
];

const s = stylex.create({
  frame: {
    height: 460,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.strokeSubtle,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: color.surfaceRaised,
  },
  narrowFrame: { maxWidth: 380 },
  shortFrame: { height: 260 },
  list: { paddingInline: 12, paddingBlock: 6 },
  emptyPane: {
    position: "relative",
    display: "grid",
    placeItems: "center",
    height: "100%",
    padding: 16,
    boxSizing: "border-box",
  },
  reading: {
    display: "flex",
    flexDirection: "column",
    gap: 12,
    paddingBlock: 16,
    paddingInline: 20,
  },
  readingHead: { display: "flex", alignItems: "center", gap: 8 },
  subject: {
    margin: 0,
    fontSize: text.headingSize,
    lineHeight: text.headingLeading,
    fontWeight: 600,
  },
  sender: { display: "flex", alignItems: "center", gap: 10 },
  from: { fontWeight: 500 },
  paragraph: { margin: 0, maxWidth: "60ch" },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  small: {
    margin: 0,
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textSecondary,
  },
  metrics: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },
  ledger: { margin: 0, padding: 0, listStyle: "none" },
  ledgerRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    paddingBlock: 10,
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.strokeSubtle,
  },
  amount: { fontVariantNumeric: "tabular-nums", fontWeight: 500 },
  amountIn: { color: color.successText },
  amountOut: { color: color.textPrimary },
});
