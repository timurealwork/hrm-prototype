# Table Filter Settings

Export: `createDataTableColumnHelper`

Docs: `/components/table-filter-settings`

Group: Data Display

Props source: docs

Also exported: `DataTableListFilter`, `DataTableDateFilter`, `DataTableDateRangeFilter`, `DataTableNumberRangeFilter`, `DataTableCustomFilter`, `DataTableFilterRenderer`

## When to use

Тип фильтра колонки: list, date, dateRange, numberRange, custom.

## Do not use when

Разметка самой таблицы — Table.

## Related

- [table](table.md)
- [table-filters](table-filters.md)

## Props

| Prop                        | Type                   | Default | Description                                                                                                                |
| --------------------------- | ---------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `columnHelper.columnFilter` | text filter            |         | Фильтр по строковому совпадению внутри одной колонки. Поддерживает placeholder и кастомные подписи Apply/Reset.            |
| `columnHelper.list`         | multi-select filter    |         | Выбор одного или нескольких значений из options/groups. Подходит для статусов, ролей, категорий и enum-полей.              |
| `columnHelper.radio`        | single-select filter   |         | Выбор одного значения радиокнопками из options/groups. Подходит, когда у колонки может быть только одно активное значение. |
| `columnHelper.date`         | single date filter     |         | Фильтр по одной дате. Внутри использует Calendar и сравнивает строки по календарному дню.                                  |
| `columnHelper.dateRange`    | date interval filter   |         | Фильтр по диапазону дат для одной колонки. Хорошо подходит для дедлайнов, createdAt и plannedAt.                           |
| `columnHelper.numberRange`  | number interval filter |         | Фильтр по диапазону чисел. Поддерживает placeholder'ы и отдельные props для min/max inputs.                                |
| `dataTableFilter.custom`    | custom renderer        |         | Полностью кастомный UI фильтра. Для него обычно нужно дополнительно определить собственный filterFn.                       |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
