# TextArea

Export: `TextArea`

Docs: `/components/text-area`

Group: Data Entry

Props source: types

## When to use

Многострочный текст (комментарий, описание).

## Do not use when

Однострочное поле — Input. Чат с вложениями — InputMessage.

## Related

- [input](input.md)
- [input-message](input-message.md)

## Props

| Prop             | Type                     | Default | Description |
| ---------------- | ------------------------ | ------- | ----------- |
| `label`          | string                   |         |             |
| `subtitle`       | string                   |         |             |
| `required`       | boolean                  |         |             |
| `hint`           | string                   |         |             |
| `hintError`      | string                   |         |             |
| `error`          | boolean                  |         |             |
| `size`           | Size                     |         |             |
| `disabled`       | boolean                  |         |             |
| `className`      | string                   |         |             |
| `inputClassName` | string                   |         |             |
| `onClear`        | () => void               |         |             |
| `resizeMode`     | "vertical" \| "both"     |         |             |
| `clearable`      | boolean                  |         |             |
| `ref`            | Ref<HTMLTextAreaElement> |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
