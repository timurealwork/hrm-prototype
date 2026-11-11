# Bubble

Export: `Bubble`

Docs: `/components/bubble`

Group: Data Display

Props source: docs

Also exported: `BubbleSide`

## When to use

Bubble оформляет сообщения мессенджера и поддерживает текст, медиа, файлы и мета-информацию через composition API.

## Props

| Prop           | Type                             | Default      | Description                                                                                    |
| -------------- | -------------------------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| `side`         | "incoming" \| "outgoing"         | `"incoming"` | Определяет выравнивание пузыря и оформление скруглений для входящего или исходящего сообщения. |
| `size`         | "xs" \| "sm" \| "md"             | `"md"`       | Управляет внутренними отступами пузыря и размерами текста/мета-информации.                     |
| `children`     | ReactNode                        |              | Bubble собирается через композицию Bubble.Text, Bubble.Meta, Bubble.Image и Bubble.File.       |
| `Bubble.Text`  | children                         |              | Основной текст сообщения с корректным переносом длинных строк.                                 |
| `Bubble.Meta`  | time, userName                   |              | Подпись с временем и именем автора, которая располагается внутри или снаружи shell.            |
| `Bubble.Image` | imageUrls, alt, wrapperClassName |              | Отображает одну или несколько картинок и автоматически подбирает сетку превью.                 |
| `Bubble.File`  | fileName, fileSize, icon, action |              | Показывает вложение файла с иконкой и опциональной кнопкой действия.                           |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
