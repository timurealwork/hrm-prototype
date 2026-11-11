# ProgressPie

Export: `ProgressPie`

Docs: `/components/progress-pie`

Group: Data Display

Props source: docs

## When to use

ProgressPie визуализирует прогресс в компактном круговом формате и адаптирует внутренний контент в зависимости от размера.

## Props

| Prop           | Type                                                                 | Default   | Description                                         |
| -------------- | -------------------------------------------------------------------- | --------- | --------------------------------------------------- |
| `size`         | "xs" \| "sm" \| "md" \| "lg"                                         | `"md"`    | Размер кругового индикатора                         |
| `progress`     | number                                                               | `0`       | Процент заполнения от 0 до 100                      |
| `color`        | "brand" \| "danger" \| "positive" \| "action" \| "warning" \| "info" | `"brand"` | Цвет активной дуги прогресса                        |
| `showIcon`     | boolean                                                              |           | Принудительно показывает иконку в центре            |
| `showProgress` | boolean                                                              |           | Принудительно показывает текст с процентом в центре |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
