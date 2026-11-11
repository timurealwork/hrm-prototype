# InputFileDrop

Export: `InputFileDrop`

Docs: `/components/input-file-drop`

Group: Data Entry

Props source: docs

## When to use

Мультифайловая зона загрузки на всю ширину контейнера с превью-тайлами как у InputMessage. PDF отображается плиткой с иконкой и именем файла; по нажатию открывается встроенный просмотрщик браузера, без генерации миниатюр. Если браузер не поддерживает просмотр PDF, документ можно скачать. В playground можно переключить варианты валидации: только image/video/audio/PDF или разные лимиты по типу через `validateFile`.

## Props

| Prop                                                 | Type                                                       | Default | Description                                                                                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value / defaultValue`                               | File[] \| null                                             |         | Выбранные файлы для контролируемого или неконтролируемого использования.                                                                             |
| `onChange`                                           | (files: File[] \| null) => void                            |         | Получает новый набор файлов после выбора, drop или удаления. Невалидные файлы сюда не попадают.                                                      |
| `accept / maxSize / maxFiles`                        | string / number / number                                   |         | MIME/расширения (`image/*`, `video/*`, `audio/*`, `.pdf`), общий лимит размера и максимальное количество. Разные лимиты по типам — в `validateFile`. |
| `validateFile`                                       | (file, context) => boolean \| string \| { valid, message } |         | Кастомная проверка после `maxSize` и `accept`. Строка или `{ valid: false }` отклоняет файл с кодом `custom`.                                        |
| `onValidationError`                                  | (error: UploadValidationError) => void                     |         | Единый канал ошибок: `max-size`, `accept`, `max-files`, `custom`. Используйте для `hintError` или toast.                                             |
| `onSizeError / onAcceptError`                        | (file: File) => void                                       |         | Legacy-колбэки для размера и типа. Вызываются вместе с `onValidationError`.                                                                          |
| `textUpload / textLoading`                           | string                                                     |         | Тексты в зоне загрузки и во время loading.                                                                                                           |
| `textMode`                                           | boolean                                                    |         | Текстовая зона без иконки. Фраза и требования задаются `textDrop` и `placeholder`.                                                                   |
| `textDrop / placeholder`                             | string                                                     |         | Фраза зоны и требования к файлу под ней. Показываются при `textMode`. `subtitle` остаётся подписью под лейблом.                                      |
| `loading / progress / onCancelUpload`                | boolean / number / () => void                              |         | Состояние загрузки DropZone, прогресс-бар и отмена (CloseBtn).                                                                                       |
| `label / hint / hintError / size / disabled / error` | field props                                                |         | Полевые пропсы как у InputImg. `hintError` обычно заполняют из `onValidationError`.                                                                  |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
