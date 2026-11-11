import {
  Size,
  Label,
  Table,
  TableColumnsModal,
  TabsOverflow,
} from "@games-alabuga/ui-kit";
import { Eye, Settings } from "lucide-react";
import { requestColumns } from "./requests.model";
import type { ColumnId, RequestRow } from "./requests.model";
import { RequestDetailsModal } from "./RequestDetailsModal";
import { useRequestsTable } from "./useRequestsTable";

interface RequestsPageProps {
  rows: readonly RequestRow[];
}

export function RequestsPage({ rows }: RequestsPageProps) {
  const table = useRequestsTable(rows);

  return (
    <>
      <Table
        data={table.visibleRows}
        columns={table.visibleColumns}
        getRowId={(row) => row.id}
        stickyHeader
        striped
        enableRowSelection
        rowActions={(row) => [
          {
            label: "Открыть",
            value: "view",
            icon: Eye,
            onClick: () => table.openRequest(row.original),
          },
        ]}
        enableColumnFilters={false}
        enableGlobalFilter={false}
        showToolbar
        toolbarProps={{
          ...table.searchToolbarProps,
          topSlot: (
            <TabsOverflow
              items={table.statusTabs}
              value={table.status}
              onValueChange={table.setStatus}
              size={Size.Sm}
              indicatorOffset={12}
            />
          ),
          maxSearchCount: 150,
          // Demo label for the custom ReactNode slot; replace with product content.
          middleSlot: <Label>middleSlot — произвольный контент</Label>,
          showResetFilters: false,
          actions: [
            {
              icon: Settings,
              label: "Настроить таблицу",
              value: "configure-columns",
              onClick: table.openColumnSettings,
            },
          ],
          actionsPlaceholder: "Настройки",
        }}
        emptyState="Заявки не найдены"
      />
      <RequestDetailsModal
        request={table.viewedRequest}
        onClose={table.closeRequest}
      />
      <TableColumnsModal<RequestRow, ColumnId>
        open={table.isColumnSettingsOpen}
        onOpenChange={table.setIsColumnSettingsOpen}
        columns={requestColumns}
        value={table.visibleColumnIds}
        onApply={table.applyColumnSettings}
        size={Size.Xs}
        title="Настройка таблицы"
      />
    </>
  );
}
