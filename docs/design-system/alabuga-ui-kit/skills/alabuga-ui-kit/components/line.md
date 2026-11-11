# Line

Export: `Line`

Docs: `/components/line`

Group: UI Kit

Props source: docs

## When to use

Line комбинирует аватар, текст и набор действий в строку списка с горизонтальной или вертикальной компоновкой.

## Props

| Prop                   | Type                        | Default      | Description                        |
| ---------------------- | --------------------------- | ------------ | ---------------------------------- |
| `title`                | string                      |              | Основной текст строки              |
| `subtitle`             | string                      |              | Подзаголовок под title             |
| `src`                  | string                      |              | Изображение для встроенного Avatar |
| `position`             | horizontal, vertical        | `horizontal` | Ориентация компонента              |
| `type`                 | default, background, border | `default`    | Стиль контейнера                   |
| `leftSlot / rightSlot` | ReactElement                |              | Слоты по краям компонента          |
| `labelGroup`           | string[]                    |              | Массив лейблов под текстом         |
| `disabled`             | boolean                     | `false`      | Неактивное состояние               |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
