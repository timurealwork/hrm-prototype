# SearchAutocomplete

Export: `SearchAutocomplete`

Group: Data Entry

Props source: types

## When to use

Строка поиска с автокомплитом (значение + onValueChange), без label/hint Input.

## Do not use when

Обычное текстовое поле — Input. Выбор из списка опций — Select.

## Related

- [input](input.md)
- [select](select.md)

## Props

| Prop            | Type                                 | Default | Description |
| --------------- | ------------------------------------ | ------- | ----------- |
| `onChange`      | ChangeEventHandler<HTMLInputElement> |         |             |
| `onValueChange` | (value: string) => void              |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
