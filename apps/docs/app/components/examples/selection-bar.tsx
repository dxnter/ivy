import {
  Badge,
  Button,
  Checkbox,
  DataTable,
  List,
  ListRow,
  SelectionBar,
  useToast,
} from "@dxnter/ui";
import type { Column } from "@dxnter/ui";
import {
  iconArchive,
  iconDownload,
  iconFileText,
  iconFolder,
  iconTrash2,
} from "@dxnter/ui/icons";
import { useState } from "react";

// SelectionBar's examples live here, not in its page, so their fixtures and
// handlers are typed.

interface Order {
  id: string;
  customer: string;
  status: "Shipped" | "Processing" | "On hold" | "Refunded";
  total: number;
}

const orders: ReadonlyArray<Order> = [
  { id: "2081", customer: "Ana Lima", status: "Shipped", total: 86.4 },
  { id: "2082", customer: "Theo Park", status: "Processing", total: 1240 },
  { id: "2083", customer: "Mara Quill", status: "On hold", total: 318.75 },
  { id: "2084", customer: "Jonah Reyes", status: "Refunded", total: 57.2 },
  { id: "2085", customer: "Ines Okafor", status: "Shipped", total: 412.9 },
];

// The orders on every page, of which the table shows the first five.
const allOrders = 312;

const tones = {
  Shipped: "success",
  Processing: "info",
  "On hold": "warning",
  Refunded: "neutral",
} as const;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const columns: ReadonlyArray<Column<Order>> = [
  { key: "id", header: "Order", mono: true, cell: (order) => `#${order.id}` },
  { key: "customer", header: "Customer", rowHeader: true },
  {
    key: "status",
    header: "Status",
    cell: (order) => (
      <Badge size="sm" tone={tones[order.status]} dot>
        {order.status}
      </Badge>
    ),
  },
  {
    key: "total",
    header: "Total",
    numeric: true,
    cell: (order) => money.format(order.total),
  },
];

const ordersWord = (count: number) =>
  `${count.toLocaleString()} ${count === 1 ? "order" : "orders"}`;

/** A selectable DataTable with a bar of actions for the selected orders. */
export function TableSelection() {
  const toast = useToast();
  const [selected, setSelected] = useState<ReadonlyArray<string>>([
    "2082",
    "2083",
  ]);
  // Every order on every page, after "Select all".
  const [everything, setEverything] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const count = everything ? allOrders : selected.length;
  const clear = () => {
    setSelected([]);
    setEverything(false);
  };
  const refunded =
    everything ||
    orders.some(
      (order) => order.status === "Refunded" && selected.includes(order.id),
    );
  const archive = () => {
    setArchiving(true);
    setTimeout(() => {
      setArchiving(false);
      toast.add({ title: `Archived ${ordersWord(count)}`, tone: "success" });
      clear();
    }, 1200);
  };
  return (
    <>
      <DataTable
        aria-label="Recent orders"
        columns={columns}
        rows={orders}
        getRowId={(order) => order.id}
        selectable
        selected={everything ? orders.map((order) => order.id) : selected}
        onSelectedChange={(ids) => {
          setSelected(ids);
          setEverything(false);
        }}
        rowLabel={(order) => `order #${order.id}`}
      />
      <SelectionBar
        count={count}
        total={allOrders}
        onSelectAll={() => setEverything(true)}
        onClear={clear}
      >
        <Button icon={iconArchive} loading={archiving} onClick={archive}>
          Archive
        </Button>
        <Button
          disabled={refunded}
          onClick={() => toast.add({ title: `Refunded ${ordersWord(count)}` })}
        >
          Refund
        </Button>
        <Button
          icon={iconDownload}
          onClick={() => toast.add({ title: `Exporting ${ordersWord(count)}` })}
        >
          Export
        </Button>
      </SelectionBar>
    </>
  );
}

const files = [
  { id: "f1", name: "Harbor survey.pdf", detail: "2.4 MB · Mar 2, 2026" },
  {
    id: "f2",
    name: "Spring planting plan.docx",
    detail: "86 KB · Feb 26, 2026",
  },
  { id: "f3", name: "Kiln temperatures.csv", detail: "14 KB · Feb 19, 2026" },
  { id: "f4", name: "Tide tables 2026.pdf", detail: "1.1 MB · Jan 8, 2026" },
];

const filesWord = (count: number) =>
  `${count} ${count === 1 ? "file" : "files"}`;

/** A List whose rows are chosen with a checkbox in the title. */
export function ListSelection() {
  const toast = useToast();
  const [selected, setSelected] = useState<ReadonlyArray<string>>([]);
  const toggle = (id: string, on: boolean) =>
    setSelected((now) => (on ? [...now, id] : now.filter((x) => x !== id)));
  const count = selected.length;
  return (
    <>
      <List aria-label="Files">
        {files.map((file) => (
          <ListRow
            key={file.id}
            icon={iconFileText}
            title={
              <Checkbox
                label={file.name}
                checked={selected.includes(file.id)}
                onCheckedChange={(on) => toggle(file.id, on)}
              />
            }
            description={file.detail}
          />
        ))}
      </List>
      <SelectionBar
        count={count}
        total={files.length}
        onSelectAll={() => setSelected(files.map((file) => file.id))}
        onClear={() => setSelected([])}
        label="Selected files"
      >
        <Button
          icon={iconFolder}
          onClick={() => toast.add({ title: `Moved ${filesWord(count)}` })}
        >
          Move
        </Button>
        <Button
          icon={iconDownload}
          onClick={() =>
            toast.add({ title: `Downloading ${filesWord(count)}` })
          }
        >
          Download
        </Button>
        <Button
          variant="danger"
          icon={iconTrash2}
          onClick={() => {
            const gone = selected;
            setSelected([]);
            toast.add({
              title: `Deleted ${filesWord(gone.length)}`,
              action: { label: "Undo", onClick: () => setSelected(gone) },
            });
          }}
        >
          Delete
        </Button>
      </SelectionBar>
    </>
  );
}
