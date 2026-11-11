# TabsOverflow

Export: `TabsOverflow`

Docs: `/components/tabs-overflow`

Group: Navigation

Props source: docs

## When to use

TabsOverflow показывает вкладки в одну строку и переносит лишние элементы в меню «Еще».

## Props

| Prop                   | Type                                     | Default | Description                                                                                                                                                                                                                                                                  |
| ---------------------- | ---------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items`                | TabsOverflowItem<T>[]                    |         | Список вкладок: value, label, disabled, counter, leftSlot и rightSlot                                                                                                                                                                                                        |
| `value / defaultValue` | T                                        |         | Управляемое или начальное выбранное значение                                                                                                                                                                                                                                 |
| `onValueChange`        | (value: T) => void                       |         | Вызывается при выборе видимой или скрытой вкладки                                                                                                                                                                                                                            |
| `size`                 | xs, sm, md                               | `md`    | Размер вкладок                                                                                                                                                                                                                                                               |
| `disabled`             | boolean                                  | `false` | Отключает все вкладки                                                                                                                                                                                                                                                        |
| `moreLabel`            | string                                   | `Еще`   | Текст кнопки, которая открывает скрытые вкладки                                                                                                                                                                                                                              |
| `sideMenu`             | boolean                                  |         | Передает sideMenu в Popover.Content для меню скрытых вкладок                                                                                                                                                                                                                 |
| `indicatorOffset`      | number                                   | `0`     | Смещение нижнего индикатора, если вкладки не внутри Header/HeaderInside. В хедере линия садится на нижнюю границу автоматически.                                                                                                                                             |
| `itemWrapper`          | ({ item, index, children }) => ReactNode |         | Необязательная обертка вокруг видимой вкладки, например Draggable. children — готовая кнопка вкладки, ее не нужно перерисовывать. Обертка не должна добавлять ширину, padding и фон (используйте inline-flex w-fit). Пункты меню «Еще» и измерение ширин она не затрагивает. |
| `className`            | string                                   |         | Класс корневого контейнера                                                                                                                                                                                                                                                   |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
