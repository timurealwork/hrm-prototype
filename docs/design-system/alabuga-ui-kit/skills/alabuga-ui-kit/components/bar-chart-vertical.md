# BarChartVertical

Export: `BarChartVertical`

Docs: `/components/bar-chart-vertical`

Group: Data Display

Props source: docs

## When to use

BarChartVertical показывает сравнение значений по категориям и поддерживает несколько серий с общей легендой.

## Props

| Prop     | Type                                            | Default | Description                                     |
| -------- | ----------------------------------------------- | ------- | ----------------------------------------------- |
| `data`   | TData[]                                         |         | Массив точек данных для отображения по оси X    |
| `series` | Array<{ dataKey: keyof TData; label?: string }> |         | Список серий: ключ данных и подпись для легенды |
| `title`  | string                                          |         | Заголовок графика                               |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
