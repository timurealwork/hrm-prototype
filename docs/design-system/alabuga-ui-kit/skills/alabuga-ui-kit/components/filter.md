# Filter

Export: `FilterPanel`

Docs: `/components/filter`

Group: Data Entry

Props source: types

## When to use

Панель FilterPanel для набора фильтров.

## Do not use when

Фильтры внутри Table — useDataTableFilters. Список опций с поиском — FilterList.

## Related

- [filter-list](filter-list.md)
- [table-filters](table-filters.md)
- [calendar-filter](calendar-filter.md)

## Props

| Prop                | Type                    | Default | Description |
| ------------------- | ----------------------- | ------- | ----------- |
| `className`         | string                  |         |             |
| `width`             | number                  |         |             |
| `bodyClassName`     | string                  |         |             |
| `footerClassName`   | string                  |         |             |
| `children`          | ReactNode               |         |             |
| `searchValue`       | string                  |         |             |
| `onSearchChange`    | (value: string) => void |         |             |
| `onSearchClear`     | () => void              |         |             |
| `searchPlaceholder` | string                  |         |             |
| `searchSlot`        | ReactNode               |         |             |
| `showSearch`        | boolean                 |         |             |
| `maxBodyHeight`     | number \| string        |         |             |
| `onScrollEnd`       | () => void              |         |             |
| `scrollEndOffset`   | number                  |         |             |
| `isLoading`         | boolean                 |         |             |
| `hasMore`           | boolean                 |         |             |
| `onReset`           | () => void              |         |             |
| `onApply`           | () => void              |         |             |
| `resetLabel`        | ReactNode               |         |             |
| `applyLabel`        | ReactNode               |         |             |
| `resetDisabled`     | boolean                 |         |             |
| `applyDisabled`     | boolean                 |         |             |
| `resetButtonType`   | Type                    |         |             |
| `resetButtonColor`  | Color                   |         |             |
| `applyButtonType`   | Type                    |         |             |
| `applyButtonColor`  | Color                   |         |             |
| `actionButtonSize`  | Size                    |         |             |
| `footer`            | ReactNode               |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
