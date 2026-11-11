# Uploader

Export: `Uploader`

Docs: `/components/uploader`

Group: Data Entry

Props source: docs

## When to use

Uploader — базовая drag-and-drop зона. Внутри InputFiles она используется как UI без собственной валидации. В standalone-режиме передайте `onFiles`, `validateFile` и/или `onValidationError`, чтобы включить тот же пайплайн ошибок, что у InputFiles и InputImg.

## Props

| Prop                                                            | Type                                                       | Default | Description                                                                                                                         |
| --------------------------------------------------------------- | ---------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `onFiles`                                                       | (files: File[]) => void                                    |         | Получает только валидные файлы после выбора или drop. Используйте для standalone-сценариев без InputFiles.                          |
| `accept / maxSize / maxFiles / multiple`                        | string / number / boolean                                  |         | Встроенные ограничения. Без `onFiles` / `onValidationError` / `validateFile` Uploader остаётся презентационным и не валидирует сам. |
| `validateFile`                                                  | (file, context) => boolean \| string \| { valid, message } |         | Кастомная проверка файла. Ошибка уходит с кодом `custom`.                                                                           |
| `onValidationError`                                             | (error: UploadValidationError) => void                     |         | Единый канал ошибок валидации. Тот же формат, что у InputFiles и InputImg.                                                          |
| `onSizeError / onAcceptError`                                   | (file: File) => void                                       |         | Legacy-колбэки для размера и типа файла.                                                                                            |
| `onDrop / onInputChange`                                        | event handlers                                             |         | Низкоуровневые обработчики. Если нужна валидация, предпочитайте `onFiles` + `onValidationError`.                                    |
| `textSelect / textDrag / placeholder / disabled / isDragActive` | UI props                                                   |         | Тексты зоны загрузки и визуальные состояния.                                                                                        |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
