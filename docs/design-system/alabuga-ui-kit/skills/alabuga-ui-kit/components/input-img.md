# InputImg

Export: `InputImg`

Docs: `/components/input-img`

Group: Data Entry

Props source: docs

## When to use

InputImg предназначен для загрузки одного изображения с превью, drag-and-drop и поддержкой асинхронной отправки файла. Валидация общая с InputFiles/Uploader: `validateFile` + `onValidationError`.

## Props

| Prop                                                              | Type                                                       | Default | Description                                                                                                                                                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `value / defaultValue`                                            | File \| string \| null                                     |         | Текущее изображение. Компонент принимает как загруженный `File`, так и внешнюю ссылку или data URL.                                                                            |
| `onChange`                                                        | (file: File \| null) => void                               |         | Вызывается после выбора нового изображения или удаления. Невалидный файл в `onChange` не попадает.                                                                             |
| `onBeforeUpload`                                                  | (file: File) => void                                       |         | Вызывается после успешной валидации, перед `onChange`. Подходит для старта собственной загрузки.                                                                               |
| `accept / maxSize`                                                | string / number                                            |         | Ограничивают допустимые форматы и максимальный размер загружаемого файла.                                                                                                      |
| `validateFile`                                                    | (file, context) => boolean \| string \| { valid, message } |         | Кастомная проверка после встроенных правил. Ошибка уходит в `onValidationError` с кодом `custom`.                                                                              |
| `onValidationError`                                               | (error: UploadValidationError) => void                     |         | Единый канал ошибок валидации. Передайте `error.message` в `hintError` или покажите toast.                                                                                     |
| `onSizeError / onAcceptError`                                     | (file: File) => void                                       |         | Legacy-колбэки. Для новых сценариев достаточно `onValidationError`.                                                                                                            |
| `loading / progress / onCancelUpload`                             | boolean / number / () => void                              |         | Используются для сценариев асинхронной загрузки с прогрессом и возможностью отмены.                                                                                            |
| `size / disabled / error / required`                              | visual props                                               |         | Управляют размером dropzone, блокировкой, ошибочным состоянием и обязательностью поля.                                                                                         |
| `fill`                                                            | boolean                                                    |         | Растягивает зону загрузки и превью на всю ширину и высоту родителя. Родителю нужна явная высота.                                                                               |
| `previewHoverEnabled / previewRemoveEnabled / previewZoomEnabled` | boolean                                                    |         | previewHoverEnabled отключает hover-оверлей и удаление, previewRemoveEnabled — только удаление. previewZoomEnabled отдельно включает кнопку просмотра при наличии изображения. |
| `label / hint / hintError / textUpload / textLoading`             | field props                                                |         | Позволяют адаптировать подписи и тексты вокруг загрузчика под конкретный сценарий.                                                                                             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
