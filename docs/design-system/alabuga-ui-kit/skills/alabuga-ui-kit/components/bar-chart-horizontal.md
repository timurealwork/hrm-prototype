# BarChartHorizontal

Export: `BarChartHorizontal`

Docs: `/components/bar-chart-horizontal`

Group: Data Display

Props source: docs

## When to use

BarChartHorizontal показывает доли категорий горизонтальными барами и легендой с подписью и процентом.

## Props

| Prop   | Type                                   | Default | Description                                                                                                              |
| ------ | -------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------ |
| `data` | Array<{ name: string; value: number }> |         | Категории и число ответов. Доля считается от суммы value. Если value больше 0, легенда показывает «Ответов: N» и процент |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
