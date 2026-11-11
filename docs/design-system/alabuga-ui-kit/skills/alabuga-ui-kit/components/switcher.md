# Switcher

Export: `Switcher`

Docs: `/components/switcher`

Group: Data Entry

Props source: types

## When to use

Переключатель настройки вкл/выкл.

## Do not use when

Согласие в форме — CheckBox. Несколько режимов — Segmented.

## Related

- [check-box](check-box.md)
- [segmented](segmented.md)

## Props

| Prop           | Type                                                     | Default | Description |
| -------------- | -------------------------------------------------------- | ------- | ----------- |
| `size`         | Size                                                     |         |             |
| `type`         | SwitcherType                                             |         |             |
| `value`        | T                                                        |         |             |
| `defaultValue` | T                                                        |         |             |
| `onClick`      | (e: ChangeEvent<HTMLInputElement> \| MouseEvent) => void |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
