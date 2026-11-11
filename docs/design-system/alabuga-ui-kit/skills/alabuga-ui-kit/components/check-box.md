# CheckBox

Export: `CheckBox`

Docs: `/components/check-box`

Group: Data Entry

Props source: types

## When to use

Независимый boolean (согласия, флаги строки).

## Do not use when

Один из взаимоисключающих вариантов — Radio. Вкл/выкл настройки — Switcher. Частичный выбор группы — MinusCheckBox.

## Related

- [minus-check-box](minus-check-box.md)
- [radio](radio.md)
- [switcher](switcher.md)

## Props

| Prop            | Type                  | Default | Description |
| --------------- | --------------------- | ------- | ----------- |
| `label`         | string                |         |             |
| `subtitle`      | string                |         |             |
| `required`      | boolean               |         |             |
| `hint`          | string                |         |             |
| `hintError`     | string                |         |             |
| `error`         | boolean               |         |             |
| `size`          | Size                  |         |             |
| `indeterminate` | boolean               |         |             |
| `inputRef`      | Ref<HTMLInputElement> |         |             |
| `scaling`       | boolean               |         |             |
| `title`         | string                |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
