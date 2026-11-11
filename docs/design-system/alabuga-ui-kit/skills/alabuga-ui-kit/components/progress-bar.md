# ProgressBar

Export: `ProgressBar`

Docs: `/components/progress-bar`

Group: Data Display

Props source: docs

## When to use

ProgressBar отображает ход выполнения задачи в линейном формате и поддерживает как единичный, так и сегментированный режим.

## Props

| Prop              | Type                                                    | Default                           | Description                                                             |
| ----------------- | ------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------- |
| `title`           | string                                                  |                                   | Заголовок процесса                                                      |
| `titleVariant`    | TextVariant                                             |                                   | Типографический вариант заголовка                                       |
| `titleColor`      | TextColor                                               | `TextColor.Basic`                 | Цвет заголовка                                                          |
| `titleShade`      | TextShade                                               |                                   | Оттенок цвета заголовка                                                 |
| `labelSize`       | "xs" \| "sm" \| "md"                                    |                                   | Размер лейбла со статусом или процентом                                 |
| `labelColor`      | LabelColor                                              |                                   | Цвет лейбла со статусом или процентом                                   |
| `labelPosition`   | "top" \| "end"                                          | `top, если есть title, иначе end` | Позиция label: сверху справа (рядом с заголовком) или справа от полоски |
| `status`          | "loading" \| "success" \| "error"                       | `"loading"`                       | Статус заполнения полосы                                                |
| `progress`        | number                                                  | `0`                               | Процент заполнения от 0 до 100                                          |
| `showStatusLabel` | boolean                                                 | `true`                            | Показывает label со статусом или процентом                              |
| `segmentedItems`  | Array<{ progress?: number; status: ProgressBarStatus }> |                                   | Набор сегментов для составного прогресса                                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
