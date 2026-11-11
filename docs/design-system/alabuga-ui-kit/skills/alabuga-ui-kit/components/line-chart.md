# LineChart

Export: `LineChart`

Docs: `/components/line-chart`

Group: Data Display

Props source: docs

## When to use

LineChart подходит для визуализации трендов во времени и сравнений нескольких метрик в одной сетке.

## Props

| Prop       | Type                                            | Default | Description                                        |
| ---------- | ----------------------------------------------- | ------- | -------------------------------------------------- |
| `data`     | TData[]                                         |         | Массив точек данных для оси X                      |
| `series`   | Array<{ dataKey: keyof TData; label?: string }> |         | Список линий: ключ значения и подпись в легенде    |
| `title`    | string                                          |         | Заголовок графика                                  |
| `lineType` | CurveType                                       |         | Тип кривой линии (например linear, monotone, step) |
| `showDots` | boolean                                         | `true`  | Показывает точки на значениях                      |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
