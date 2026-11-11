# Field

Export: `FieldWrapper`

Group: Data Entry

Props source: types

Also exported: `FieldLabel`, `FieldHint`

## When to use

Сборка поля: FieldLabel, FieldHint, FieldWrapper вокруг кастомного контрола.

## Do not use when

Готовый Input/Select уже содержат label/hint. Декоративный бейдж — Label.

## Related

- [label](label.md)
- [input](input.md)
- [text](text.md)

## Props

| Prop        | Type      | Default | Description |
| ----------- | --------- | ------- | ----------- |
| `size`      | Size      |         |             |
| `label`     | string    |         |             |
| `required`  | boolean   |         |             |
| `disabled`  | boolean   |         |             |
| `hint`      | string    |         |             |
| `hintError` | string    |         |             |
| `error`     | boolean   |         |             |
| `inputId`   | string    |         |             |
| `hintId`    | string    |         |             |
| `className` | string    |         |             |
| `children`  | ReactNode |         |             |

## Example

```tsx
import {
  FieldLabel,
  FieldHint,
  FieldWrapper,
  Size,
} from "@games-alabuga/ui-kit";

<FieldWrapper size={Size.Sm} label="Имя" hint="Как в паспорте">
  {children}
</FieldWrapper>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
