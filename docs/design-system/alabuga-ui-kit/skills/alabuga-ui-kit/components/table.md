# Table

Export: `Table`

Docs: `/components/table`

Group: Data Display

Props source: docs

Also exported: `useTable`, `useDataTableController`, `DataTableRadioFilter`

## When to use

Табличные данные: сортировка, выбор строк, inline-edit, виртуализация, дозагрузка.

## Do not use when

Фасетный список фильтров без грида — FilterList. Настройки колонок — TableColumnsModal.

## Related

- [table-filters](table-filters.md)
- [table-filter-settings](table-filter-settings.md)
- [table-columns-modal](table-columns-modal.md)
- [filter-list](filter-list.md)

## Props

| Prop                                                                      | Type                                                                    | Default | Description                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data`                                                                    | TData[]                                                                 |         | Массив строк, который таблица отображает и обрабатывает.                                                                                                                                                                                                                                                         |
| `columns`                                                                 | ColumnDef<TData>[]                                                      |         | Описание колонок через `createDataTableColumnHelper` или совместимые ColumnDef.                                                                                                                                                                                                                                  |
| `getRowId`                                                                | (row: TData, index: number) => string                                   |         | Стабильный идентификатор строки. Рекомендуется для выбора, редактирования и вложенных строк.                                                                                                                                                                                                                     |
| `filters / globalFilter / onGlobalFilterChange`                           | TableFiltersState / string / OnChangeFn<string>                         |         | Подключение локальных фильтров и глобального поиска, обычно вместе с `useDataTableFilters`.                                                                                                                                                                                                                      |
| `loading / loadingState / emptyState`                                     | boolean / ReactNode / ReactNode                                         |         | При `loading` без `loadingState` показывается скелетон строк с ширинами колонок. `loadingState` подменяет тело таблицы кастомным контентом. При пустых строках — «Нет данных для отображения» или `emptyState`. Шапка остаётся, таблица скроллится по X, заглушка держится по центру видимой области.            |
| `showToolbar / toolbarProps`                                              | boolean / DataTableToolbarProps                                         |         | Подключает встроенный тулбар с поиском, слотами и меню действий. `toolbarProps.actionsIcon` по умолчанию — шестерёнка; `null` убирает левую иконку кнопки действий. `toolbarProps.showResetFilters` (по умолчанию `true`) показывает кнопку «Сбросить фильтры»; передайте `false`, если сброс делает внешний UI. |
| `enableRowSelection / rowSelection / onRowSelectionChange`                | boolean / RowSelectionState / OnChangeFn<RowSelectionState>             |         | Управление чекбоксами выбора строк и контролируемым состоянием выделения.                                                                                                                                                                                                                                        |
| `stickyHeader / striped / bordered / compact / embedded`                  | boolean                                                                 |         | Основные визуальные режимы таблицы для экранов, карточек и встроенных сценариев.                                                                                                                                                                                                                                 |
| `virtualized / rowHeight / overscan`                                      | boolean / number / number                                               |         | Виртуализация длинных списков с управлением высотой строк и запасом рендера.                                                                                                                                                                                                                                     |
| `hasMore / isFetchingMore / onLoadMore / onScrollEnd / loadMoreThreshold` | boolean / boolean / () => void / () => void / number                    |         | Инструменты для infinite scroll. `onScrollEnd` срабатывает при достижении конца списка, а `onLoadMore` дополнительно помогает дозагружать данные, если `hasMore=true`.                                                                                                                                           |
| `enableNestedRows / getSubRows / renderExpandedContent`                   | boolean / (row) => TData[] \| undefined / ({ row, table }) => ReactNode |         | Раскрытие иерархии данных или дополнительного контента внутри строки.                                                                                                                                                                                                                                            |
| `editable / isCellEditable / onCellValueChange / cellEditor`              | boolean / predicate / callback / renderer                               |         | Включает inline-редактирование ячеек и кастомные редакторы значений.                                                                                                                                                                                                                                             |
| `rowActions / popoverAction / footerSlot`                                 | function / boolean \| props / ReactNode                                 |         | Расширения для массовых действий, контекстных меню и нижнего слота таблицы.                                                                                                                                                                                                                                      |

## Example

```tsx
import {
  Table,
  useTable,
  createDataTableColumnHelper,
} from "@games-alabuga/ui-kit";

const columnHelper = createDataTableColumnHelper<Row>();
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
