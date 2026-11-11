# InputMessage

Export: `InputMessage`

Group: Data Entry

Props source: types

## When to use

Поле чата: текст, вложения, отправка, лимит файлов.

## Do not use when

Обычный многострочный ввод без send/файлов — TextArea. Загрузка файлов формы — InputFiles / InputFileDrop.

## Related

- [text-area](text-area.md)
- [input-files](input-files.md)
- [input-file-drop](input-file-drop.md)

## Props

| Prop                      | Type                                                               | Default | Description |
| ------------------------- | ------------------------------------------------------------------ | ------- | ----------- |
| `value`                   | string                                                             |         |             |
| `defaultValue`            | string                                                             |         |             |
| `onChange`                | ({ value, files, errorMessage }: InputMessageOnChangeArgs) => void |         |             |
| `placeholder`             | string                                                             |         |             |
| `disabled`                | boolean                                                            |         |             |
| `showAttachments`         | boolean                                                            |         |             |
| `sendDisabled`            | boolean                                                            |         |             |
| `onSend`                  | (value?: string, files?: File[]) => void                           |         |             |
| `onKeyDown`               | (event: KeyboardEvent<HTMLTextAreaElement>) => void                |         |             |
| `className`               | string                                                             |         |             |
| `textareaClassName`       | string                                                             |         |             |
| `popoverContentClassName` | string                                                             |         |             |
| `maxRows`                 | number                                                             |         |             |
| `fileAccept`              | string                                                             |         |             |
| `maxFileCount`            | number                                                             |         |             |
| `maxFileSize`             | number                                                             |         |             |

## Example

```tsx
import { InputMessage } from "@games-alabuga/ui-kit";

<InputMessage
  placeholder="Сообщение"
  onSend={(value, files) => send(value, files)}
/>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
