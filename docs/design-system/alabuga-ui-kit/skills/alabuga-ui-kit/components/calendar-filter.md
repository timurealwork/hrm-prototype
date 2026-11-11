# CalendarFilterPanel

Export: `CalendarFilterPanel`

Group: Data Entry

Props source: types

Also exported: `useCalendarFilterState`, `areCalendarFilterDatesEqual`, `normalizeCalendarFilterDate`

## When to use

Панель фильтра по одной дате с Apply/Reset (черновик + календарь).

## Do not use when

Дата в форме — DatePicker. Сетка без футера фильтра — Calendar. Диапазон — DateRange.

## Related

- [calendar](calendar.md)
- [date-picker](date-picker.md)
- [filter](filter.md)

## Props

| Prop                | Type                                 | Default | Description |
| ------------------- | ------------------------------------ | ------- | ----------- |
| `value`             | Date                                 |         |             |
| `defaultValue`      | Date                                 |         |             |
| `onApply`           | (value?: Date) => void               |         |             |
| `className`         | string                               |         |             |
| `width`             | number                               |         |             |
| `calendarClassName` | string                               |         |             |
| `resetLabel`        | ReactNode                            |         |             |
| `applyLabel`        | ReactNode                            |         |             |
| `calendarProps`     | Omit<CalendarBaseProps, "className"> |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
