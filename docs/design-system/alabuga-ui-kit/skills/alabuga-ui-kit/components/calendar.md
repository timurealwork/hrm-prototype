# Calendar

Export: `Calendar`

Docs: `/components/calendar`

Group: Data Entry

Props source: types

## When to use

Календарная сетка выбора даты.

## Do not use when

Диапазон дат — DateRange. Дата в поле формы — DatePicker. Фильтр с Apply/Reset — CalendarFilterPanel.

## Related

- [date-range](date-range.md)
- [date-picker](date-picker.md)
- [calendar-filter](calendar-filter.md)

## Props

| Prop               | Type                                                                                       | Default | Description |
| ------------------ | ------------------------------------------------------------------------------------------ | ------- | ----------- |
| `disabled`         | DisabledDates                                                                              |         |             |
| `minDate`          | Date                                                                                       |         |             |
| `maxDate`          | Date                                                                                       |         |             |
| `displayMonth`     | Date                                                                                       |         |             |
| `locale`           | Locale                                                                                     |         |             |
| `numberOfMonths`   | number                                                                                     |         |             |
| `weekStartsOn`     | WeekStartsOn                                                                               |         |             |
| `showSelectedDate` | boolean                                                                                    |         |             |
| `pickerType`       | CalendarPickerType                                                                         |         |             |
| `dateColors`       | DateColors                                                                                 |         |             |
| `mode`             | "single" \| "multiple" \| "range"                                                          |         |             |
| `value`            | Date \| Date[] \| DateRange                                                                |         |             |
| `defaultValue`     | Date \| Date[] \| DateRange                                                                |         |             |
| `onChange`         | (date: Date \| undefined) => void \| (dates: Date[]) => void \| (range: DateRange) => void |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
