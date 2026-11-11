# Counter

Export: `Counter`

Docs: `/components/counter`

Group: UI Kit

Props source: docs

Also exported: `CounterVariant`

## When to use

Counter отображает числовые значения в компактном формате с вариантами цвета и ограничением по максимальному числу.

## Props

| Prop       | Type                   | Default  | Description                           |
| ---------- | ---------------------- | -------- | ------------------------------------- |
| `count`    | number                 |          | Числовое значение счетчика            |
| `maxCount` | number                 |          | Ограничение для формата, например 99+ |
| `size`     | xs, sm, md             | `sm`     | Размер счетчика                       |
| `variant`  | accent, neutral, white | `accent` | Цветовой вариант                      |
| `empty`    | boolean                | `false`  | Показывает только форму без значения  |
| `disabled` | boolean                | `false`  | Неактивное состояние                  |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
