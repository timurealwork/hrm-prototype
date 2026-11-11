import { useMemo, useState } from "react";
import { useDataTableController } from "@games-alabuga/ui-kit";
import {
  columnIds,
  filterRequests,
  getRequestStatusTabs,
  normalizeColumnSelection,
  requestColumns,
} from "./requests.model";
import type { ColumnId, RequestRow, StatusTab } from "./requests.model";

export function useRequestsTable(rows: readonly RequestRow[]) {
  const [status, setStatus] = useState<StatusTab>("all");
  const [visibleColumnIds, setVisibleColumnIds] = useState<ColumnId[]>([
    ...columnIds,
  ]);
  const [isColumnSettingsOpen, setIsColumnSettingsOpen] = useState(false);
  const [viewedRequest, setViewedRequest] = useState<RequestRow | null>(null);
  const controller = useDataTableController({
    columns: requestColumns,
    toolbarProps: { searchPlaceholder: "Поиск" },
  });
  const statusTabs = useMemo(() => getRequestStatusTabs(rows), [rows]);
  const visibleRows = useMemo(
    () => filterRequests(rows, status, controller.searchValue),
    [rows, status, controller.searchValue]
  );
  const visibleColumns = useMemo(
    () =>
      requestColumns.filter((column) => visibleColumnIds.includes(column.id)),
    [visibleColumnIds]
  );

  function openColumnSettings() {
    setIsColumnSettingsOpen(true);
  }

  function resetFilters() {
    setStatus("all");
    controller.clearAll();
  }

  function closeRequest() {
    setViewedRequest(null);
  }

  function applyColumnSettings(selected: ColumnId[]) {
    setVisibleColumnIds(normalizeColumnSelection(selected));
    setIsColumnSettingsOpen(false);
  }

  return {
    status,
    setStatus,
    statusTabs,
    hasActiveFilters: status !== "all" || controller.searchValue.length > 0,
    resetFilters,
    viewedRequest,
    openRequest: setViewedRequest,
    closeRequest,
    visibleRows,
    visibleColumns,
    visibleColumnIds,
    searchToolbarProps: controller.toolbarProps,
    isColumnSettingsOpen,
    setIsColumnSettingsOpen,
    openColumnSettings,
    applyColumnSettings,
  };
}
