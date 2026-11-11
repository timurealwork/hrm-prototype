# FilterList

Export: `FilterList`

Docs: `/components/filter-list`

Group: Data Entry

Props source: types

Also exported: `FilterListCountLabel`, `FilterListPanel`, `useFilterState`, `useFilterSearch`, `useFilterGroups`

## When to use

Список опций фильтра с поиском/группами (не грид).

## Do not use when

Таблица данных — Table. Колоночные фильтры грида — table-filters.

## Related

- [filter](filter.md)
- [table-filters](table-filters.md)

## Props

| Prop                  | Type                                    | Default | Description |
| --------------------- | --------------------------------------- | ------- | ----------- |
| `options`             | FilterListOption<T>[]                   |         |             |
| `groups`              | FilterListGroup<T>[]                    |         |             |
| `value`               | T[]                                     |         |             |
| `onChange`            | (value: T[]) => void                    |         |             |
| `showSelectAll`       | boolean                                 |         |             |
| `selectAllLabel`      | ReactNode                               |         |             |
| `size`                | Size                                    |         |             |
| `className`           | string                                  |         |             |
| `groupClassName`      | string                                  |         |             |
| `groupLabelClassName` | string                                  |         |             |
| `itemClassName`       | string                                  |         |             |
| `getOptionKey`        | (option: FilterListOption<T>) => string |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
