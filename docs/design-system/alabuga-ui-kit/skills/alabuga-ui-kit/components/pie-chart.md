# PieChart

Export: `PieChart`

Docs: `/components/pie-chart`

Group: Data Display

Props source: docs

## When to use

PieChart подходит для отображения структуры данных и долей категорий. Для donut-варианта можно добавить центральный текст с ключевым показателем.

## Props

| Prop                   | Type                                                                             | Default   | Description                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| `type`                 | "pie" \| "donut"                                                                 | `"donut"` | Определяет вариант отображения: круг или кольцо                                                                |
| `data`                 | Array<{ name: string; value: number; caption?: (percent: number) => ReactNode }> |           | Список сегментов диаграммы. caption — необязательная вторая строка легенды, получает долю сегмента в процентах |
| `hasInteractiveLegend` | boolean                                                                          | `false`   | Позволяет скрывать сегменты через легенду                                                                      |
| `title`                | string                                                                           |           | Текст в центре для типа "donut"                                                                                |
| `subtitle`             | string                                                                           |           | Подпись в центре для типа "donut"                                                                              |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
