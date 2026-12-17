import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dxnter/ui";

import { mount } from "./mount.tsx";

mount(
  <Table caption="Invoices">
    <TableHeader>
      <TableRow>
        <TableHead>Invoice</TableHead>
        <TableHead numeric>Amount</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>#1042</TableCell>
        <TableCell numeric>$86.40</TableCell>
      </TableRow>
    </TableBody>
  </Table>,
);
