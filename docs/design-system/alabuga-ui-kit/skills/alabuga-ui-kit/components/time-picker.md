# TimePicker

Export: `TimePicker`

Docs: `/components/time-picker`

Group: Data Entry

Props source: types

## When to use

Выбор времени.

## Do not use when

Дата — DatePicker / DateRange. Таймлайн — TimeBar.

## Related

- [time-bar](time-bar.md)
- [date-range](date-range.md)
- [date-picker](date-picker.md)

## Props

| Prop                | Type                        | Default | Description |
| ------------------- | --------------------------- | ------- | ----------- |
| `label`             | string                      |         |             |
| `subtitle`          | string                      |         |             |
| `required`          | boolean                     |         |             |
| `hint`              | string                      |         |             |
| `hintError`         | string                      |         |             |
| `error`             | boolean                     |         |             |
| `id`                | string                      |         |             |
| `size`              | Size                        |         |             |
| `disabled`          | boolean                     |         |             |
| `value`             | string                      |         |             |
| `time`              | TimeValue                   |         |             |
| `defaultValue`      | string                      |         |             |
| `defaultTime`       | TimeValue                   |         |             |
| `onChangeValue`     | (value?: string) => void    |         |             |
| `onChangeTime`      | (value?: TimeValue) => void |         |             |
| `onClear`           | () => void                  |         |             |
| `placeholder`       | string                      |         |             |
| `className`         | string                      |         |             |
| `fieldClassName`    | string                      |         |             |
| `format`            | string                      |         |             |
| `minTime`           | TimeValue \| string         |         |             |
| `maxTime`           | TimeValue \| string         |         |             |
| `showSeconds`       | boolean                     |         |             |
| `use24Hour`         | boolean                     |         |             |
| `showNowButton`     | boolean                     |         |             |
| `showConfirmButton` | boolean                     |         |             |
| `nowButtonText`     | string                      |         |             |
| `confirmButtonText` | string                      |         |             |
| `rightSlot`         | ReactNode                   |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
