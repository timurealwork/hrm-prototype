import type { ColumnDef } from "@games-alabuga/ui-kit";

export type RequestStatus = "new" | "active" | "done";
export type StatusTab = "all" | RequestStatus;
export interface RequestRow {
  id: string;
  title: string;
  status: RequestStatus;
}

export const statusLabels: Record<RequestStatus, string> = {
  new: "Новая",
  active: "В работе",
  done: "Готово",
};

export const statusTabs: { value: StatusTab; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "new", label: "Новые" },
  { value: "active", label: "В работе" },
  { value: "done", label: "Готово" },
];

export function getRequestStatusTabs(rows: readonly RequestRow[]) {
  const counts: Record<StatusTab, number> = {
    all: rows.length,
    new: 0,
    active: 0,
    done: 0,
  };
  for (const row of rows) counts[row.status] += 1;
  return statusTabs.map((tab) => ({
    ...tab,
    counterProps: { count: counts[tab.value] },
  }));
}

export const columnIds = ["id", "title", "status"] as const;
export type ColumnId = (typeof columnIds)[number];

export const requestColumns: (ColumnDef<RequestRow> & { id: ColumnId })[] = [
  { id: "id", accessorKey: "id", header: "Номер" },
  { id: "title", accessorKey: "title", header: "Заявка" },
  {
    id: "status",
    accessorKey: "status",
    header: "Статус",
    cell: ({ row }) => statusLabels[row.original.status],
  },
];

export function filterRequests(
  rows: readonly RequestRow[],
  status: StatusTab,
  search: string
) {
  const query = search.trim().toLowerCase();
  return rows.filter((row) => {
    const matchesStatus = status === "all" || row.status === status;
    const searchableText = `${row.id} ${row.title} ${statusLabels[row.status]}`;
    return matchesStatus && searchableText.toLowerCase().includes(query);
  });
}

export function normalizeColumnSelection(
  selected: readonly ColumnId[]
): ColumnId[] {
  const next = columnIds.filter((id) => selected.includes(id));
  return next.length > 0 ? next : ["id"];
}
