# Download

Export: `Download`

Docs: `/components/download`

Group: UI Kit

Props source: docs

## When to use

Download показывает карточку файла с именем, размером и действием скачивания.

## Props

| Prop              | Type       | Default          | Description                                        |
| ----------------- | ---------- | ---------------- | -------------------------------------------------- |
| `fileName`        | ReactNode  |                  | Имя файла, отображаемое в заголовке                |
| `fileSize`        | ReactNode  |                  | Размер файла под именем                            |
| `icon`            | LucideIcon | `FileText`       | Иконка слева от имени файла                        |
| `withBackground`  | boolean    | `true`           | Показывать фон у блока файла                       |
| `action`          | ReactNode  |                  | Кастомный слот действия вместо кнопки скачивания   |
| `onActionClick`   | () => void |                  | Обработчик клика по кнопке скачивания по умолчанию |
| `actionAriaLabel` | string     | `"Скачать файл"` | ARIA-лейбл кнопки скачивания                       |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
