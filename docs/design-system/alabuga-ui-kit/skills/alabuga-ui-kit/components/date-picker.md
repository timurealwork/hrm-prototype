# DatePicker

Export: `DatePicker`

Group: Data Entry

Props source: types

## When to use

Одна дата в поле формы (инпут + календарь, format, clear).

## Do not use when

Календарная сетка без поля — Calendar. Диапазон — DateRange. Только время — TimePicker.

## Related

- [calendar](calendar.md)
- [date-range](date-range.md)
- [time-picker](time-picker.md)

## Props

| Prop            | Type                                 | Default | Description |
| --------------- | ------------------------------------ | ------- | ----------- |
| `size`          | Size                                 |         |             |
| `label`         | string                               |         |             |
| `value`         | string                               |         |             |
| `defaultValue`  | string                               |         |             |
| `onChangeInput` | (value?: string) => void             |         |             |
| `onChangeDate`  | (date?: Date) => void                |         |             |
| `placeholder`   | string                               |         |             |
| `icon`          | LucideIcon                           |         |             |
| `rightSlot`     | ReactNode                            |         |             |
| `disabled`      | boolean                              |         |             |
| `error`         | boolean                              |         |             |
| `hintError`     | string                               |         |             |
| `className`     | string                               |         |             |
| `required`      | boolean                              |         |             |
| `onClear`       | () => void                           |         |             |
| `variant`       | InputVariant                         |         |             |
| `format`        | string                               |         |             |
| `hint`          | string                               |         |             |
| `minDate`       | Date \| string                       |         |             |
| `maxDate`       | Date \| string                       |         |             |
| `calendarProps` | Omit<CalendarBaseProps, "className"> |         |             |

## Example

```tsx
import { DatePicker, Size } from "@games-alabuga/ui-kit";

<DatePicker
  label="Дата"
  size={Size.Sm}
  onChangeDate={(date) => setDate(date)}
/>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
