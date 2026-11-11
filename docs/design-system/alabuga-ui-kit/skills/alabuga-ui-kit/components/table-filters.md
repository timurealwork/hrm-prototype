# Table Filters

Export: `useDataTableFilters`

Docs: `/components/table-filters`

Group: Data Display

Props source: docs

Also exported: `dataTableFilter`, `getDataTableFilterDefaultValues`

## When to use

Фильтры Table через useDataTableFilters и column filter config.

## Do not use when

Отдельный фасетный список вне таблицы — FilterList. Саму таблицу не заменяет.

## Related

- [table](table.md)
- [table-filter-settings](table-filter-settings.md)
- [filter-list](filter-list.md)

## Props

| Prop                     | Type                                | Default | Description                                                                      |
| ------------------------ | ----------------------------------- | ------- | -------------------------------------------------------------------------------- |
| `values`                 | TSchema                             |         | Текущие значения всех фильтров в удобной объектной форме по id колонок.          |
| `setValue / getValue`    | (id, value) => void / (id) => value |         | Императивное чтение и обновление конкретного фильтра из внешнего UI.             |
| `clearValue / clearAll`  | (id) => void / () => void           |         | Сброс одного фильтра или всей схемы обратно к defaultValue/пустым значениям.     |
| `hasValue / activeCount` | (id) => boolean / number            |         | Проверка, активен ли конкретный фильтр, и количество активных фильтров в целом.  |
| `columnFiltersState`     | ColumnFiltersState                  |         | Формат TanStack Table. Полезен для ручной синхронизации с таблицей или сервером. |
| `onColumnFiltersChange`  | OnChangeFn<ColumnFiltersState>      |         | Обработчик для controlled-режима, если состояние фильтров приходит извне.        |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
