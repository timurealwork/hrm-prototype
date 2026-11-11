# FileTilePreview

Export: `FileTilePreview`

Group: Data Display

Props source: types

## When to use

Компактная плитка локального File с удалением и встроенным просмотром изображения, видео или PDF. Для остальных файлов отображаются имя, размер и иконка. disabled скрывает удаление, сохраняя просмотр.

## Do not use when

Выбор файлов — InputFiles или InputFileDrop. Галерея изображений — Photo.

## Related

- [input-files](input-files.md)
- [input-file-drop](input-file-drop.md)
- [photo](photo.md)

## Props

| Prop       | Type       | Default | Description |
| ---------- | ---------- | ------- | ----------- |
| `file`     | File       |         |             |
| `onRemove` | () => void |         |             |
| `disabled` | boolean    |         |             |

## Example

```tsx
import {
  FileTilePreview,
  type FileTilePreviewProps,
} from "@games-alabuga/ui-kit";

function AttachmentPreview({ file, onRemove }: FileTilePreviewProps) {
  return <FileTilePreview file={file} onRemove={onRemove} />;
}
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
