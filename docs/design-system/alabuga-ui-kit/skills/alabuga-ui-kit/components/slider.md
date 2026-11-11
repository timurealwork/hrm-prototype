# Slider

Export: `Slider`

Docs: `/components/slider`

Group: Data Entry

Props source: types

## When to use

Числовой ползунок (громкость, прогресс ввода).

## Do not use when

Диапазон дат — DateRange. Число с клавиатуры — InputNumber.

## Related

- [input-number](input-number.md)

## Props

| Prop                | Type                    | Default | Description |
| ------------------- | ----------------------- | ------- | ----------- |
| `value`             | number                  |         |             |
| `onValueChange`     | (value: number) => void |         |             |
| `min`               | number                  |         |             |
| `max`               | number                  |         |             |
| `step`              | number                  |         |             |
| `showValuePopover`  | boolean                 |         |             |
| `alwaysShowPopover` | boolean                 |         |             |
| `disabled`          | boolean                 |         |             |
| `aria-label`        | string                  |         |             |
| `label`             | string                  |         |             |
| `hint`              | string                  |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
