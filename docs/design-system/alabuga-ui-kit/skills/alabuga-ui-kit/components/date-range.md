# DateRange

Export: `DateRange`

Docs: `/components/date-range`

Group: Data Entry

Props source: docs

Also exported: `DateRangeCompact`

## When to use

DateRange используется для выбора диапазона дат и, при необходимости, времени для каждой границы диапазона.

## Related

- [date-picker](date-picker.md)
- [calendar](calendar.md)
- [time-picker](time-picker.md)

## Props

| Prop                                | Type                                                            | Default | Description                                                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `value / defaultValue`              | DateRangeValue ({ start?: Date \| Dayjs; end?: Date \| Dayjs }) |         | Текущее значение диапазона дат в controlled и uncontrolled режимах. Границы принимают `Date` или `Dayjs`.                                      |
| `onChange`                          | (value: DateRangeValue) => void                                 |         | Вызывается при изменении даты начала, конца или времени. Тип совпадает с `value`: границы как `Date \| Dayjs` (в runtime возвращается `Date`). |
| `onClear`                           | () => void                                                      |         | Колбэк очистки выбранного диапазона.                                                                                                           |
| `showTimeBar`                       | boolean                                                         | `false` | Показывает панель выбора времени рядом с календарем.                                                                                           |
| `size`                              | xs \| sm \| md                                                  | `md`    | Размер поля выбора диапазона.                                                                                                                  |
| `hint / hintError`                  | string                                                          |         | Подсказки поля.                                                                                                                                |
| `required / disabled`               | boolean                                                         |         | Состояния обязательности (звёздочка в углу поля) и недоступности поля.                                                                         |
| `error / startError / endError`     | boolean                                                         |         | Общее состояние ошибки и ошибки отдельных границ диапазона.                                                                                    |
| `placeholderStart / placeholderEnd` | string                                                          |         | Плейсхолдеры для полей даты начала и даты окончания диапазона.                                                                                 |
| `timeBarFooter`                     | ReactNode                                                       |         | Кастомный футер для встроенного TimeBar.                                                                                                       |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
