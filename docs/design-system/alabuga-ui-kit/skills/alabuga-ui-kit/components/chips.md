# Chips

Export: `Chips`

Docs: `/components/chips`

Group: UI Kit

Props source: docs

## When to use

Chips используется для компактного выбора фильтров, тегов и категорий с поддержкой иконок и счетчика.

## Props

| Prop        | Type          | Default | Description                                                |
| ----------- | ------------- | ------- | ---------------------------------------------------------- |
| `children`  | ReactNode     |         | Текст чипса (недоступен в режиме iconOnly)                 |
| `size`      | xs, sm, md    | `md`    | Размер компонента                                          |
| `type`      | fill, outline | `fill`  | Визуальный стиль чипса                                     |
| `selected`  | boolean       | `false` | Состояние выбора                                           |
| `iconLeft`  | LucideIcon    |         | Иконка слева от текста                                     |
| `iconRight` | LucideIcon    |         | Иконка справа от текста                                    |
| `iconOnly`  | LucideIcon    |         | Режим только с иконкой без текста и счетчика               |
| `count`     | number        |         | Числовой счетчик внутри компонента                         |
| `scaling`   | boolean       | `true`  | Включает scale-анимацию при взаимодействии                 |
| `disabled`  | boolean       | `false` | Неактивное состояние                                       |
| `asChild`   | boolean       | `false` | Позволяет отрисовать чипс через Slot с кастомным элементом |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
