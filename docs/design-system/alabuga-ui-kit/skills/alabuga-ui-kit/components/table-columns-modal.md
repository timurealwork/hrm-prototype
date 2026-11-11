# TableColumnsModal

Export: `TableColumnsModal`

Group: Data Display

Props source: types

Also exported: `useTableColumnsModalOptions`

## When to use

Модалка показа/скрытия колонок Table (value, onApply).

## Do not use when

Сама таблица — Table. Конфиг фильтра колонки — table-filter-settings.

## Related

- [table](table.md)
- [modal](modal.md)

## Props

| Prop              | Type                         | Default | Description |
| ----------------- | ---------------------------- | ------- | ----------- |
| `columns`         | ColumnDef<TData>[]           |         |             |
| `options`         | TableColumnsModalOption<T>[] |         |             |
| `open`            | boolean                      |         |             |
| `onOpenChange`    | (open: boolean) => void      |         |             |
| `value`           | T[]                          |         |             |
| `onApply`         | (value: T[]) => void         |         |             |
| `title`           | ReactNode                    |         |             |
| `subtitle`        | ReactNode                    |         |             |
| `cancelLabel`     | ReactNode                    |         |             |
| `applyLabel`      | ReactNode                    |         |             |
| `size`            | Size                         |         |             |
| `showCloseButton` | boolean                      |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
