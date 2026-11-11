# InputFiles

Export: `InputFiles`

Docs: `/components/input-files`

Group: Data Entry

Props source: docs

## When to use

InputFiles покрывает сценарии одиночной и множественной загрузки файлов с drag-and-drop, просмотром, валидацией и отображением прогресса. Ошибки валидации не рисуются сами — их нужно обработать через `onValidationError` и передать в `error` / `hintError`.

## Props

| Prop                                                | Type                                                       | Default | Description                                                                                                                    |
| --------------------------------------------------- | ---------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `value / defaultValue`                              | File[] \| null                                             |         | Выбранные файлы для контролируемого или неконтролируемого использования компонента.                                            |
| `onChange`                                          | (files: File[] \| null) => void                            |         | Получает новый набор файлов после выбора, перетаскивания или удаления. Невалидные файлы сюда не попадают.                      |
| `multiple / maxFiles`                               | boolean / number                                           |         | Разрешают множественную загрузку и ограничивают максимальное количество файлов. Превышение лимита даёт ошибку `max-files`.     |
| `accept / maxSize`                                  | string / number                                            |         | Определяют допустимые MIME-типы/расширения и предельный размер одного файла в байтах.                                          |
| `validateFile`                                      | (file, context) => boolean \| string \| { valid, message } |         | Кастомная проверка после `maxSize` и `accept`. Строка или `{ valid: false }` отклоняет файл с кодом `custom`.                  |
| `onValidationError`                                 | (error: UploadValidationError) => void                     |         | Единый канал ошибок: `max-size`, `accept`, `max-files`, `custom`. Используйте, чтобы выставить `hintError` или показать toast. |
| `onSizeError / onAcceptError`                       | (file: File) => void                                       |         | Legacy-колбэки для размера и типа. Вызываются вместе с `onValidationError` для совместимости.                                  |
| `viewMode / showDownload / downloadUrl`             | boolean / string                                           |         | Переводят компонент в режим просмотра уже загруженных файлов и включают скачивание.                                            |
| `isLoading / uploaderPercent`                       | boolean / number                                           |         | Используются для отображения состояния загрузки и прогресса.                                                                   |
| `label / subtitle / hint / hintError / placeholder` | field props                                                |         | Настраивают контент вокруг зоны загрузки. `hintError` обычно заполняют из `onValidationError`.                                 |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
