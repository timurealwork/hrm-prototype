# Segmented

Export: `Segmented`

Docs: `/components/segmented`

Group: Navigation

Props source: docs

## When to use

Segmented переключает значение между несколькими взаимоисключающими вариантами и визуально подсвечивает активный элемент индикатором.

## Props

| Prop                   | Type                 | Default      | Description                                            |
| ---------------------- | -------------------- | ------------ | ------------------------------------------------------ |
| `options`              | SegmentedOption[]    |              | Массив опций с label и value                           |
| `value / defaultValue` | string \| number     |              | Управляемое или начальное значение выбранного сегмента |
| `onChange`             | (value) => void      |              | Вызывается при выборе нового сегмента                  |
| `position`             | horizontal, vertical | `horizontal` | Ориентация сегментов                                   |
| `shape`                | default, round       | `default`    | Форма компонента и индикатора                          |
| `size`                 | xs, sm, md           | `sm`         | Размер внутренних табов                                |
| `className`            | string               |              | Дополнительные CSS-классы контейнера                   |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
