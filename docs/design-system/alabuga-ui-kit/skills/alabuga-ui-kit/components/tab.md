# Tab

Export: `Tab`

Docs: `/components/tab`

Group: Navigation

Props source: docs

## When to use

Tab используется как отдельная вкладка для навигации между разделами или состояниями.

## Props

| Prop                             | Type                 | Default | Description                                               |
| -------------------------------- | -------------------- | ------- | --------------------------------------------------------- |
| `children`                       | ReactNode            |         | Контент таба                                              |
| `type`                           | fill, ghost, outline | `fill`  | Визуальный вариант таба                                   |
| `size`                           | xs, sm, md           | `md`    | Размер таба                                               |
| `selected`                       | boolean              | `false` | Отмечает таб как выбранный и выставляет aria-selected     |
| `iconLeft`                       | LucideIcon           |         | Иконка слева от текста                                    |
| `count`                          | number               |         | Числовой бейдж справа от текста                           |
| `scaling`                        | boolean              | `false` | Включает scale-анимацию при взаимодействии                |
| `asChild`                        | boolean              | `false` | Позволяет отрисовать таб через Slot c кастомным элементом |
| `disabled / onClick / className` | button attributes    |         | Поддерживаются стандартные атрибуты button                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
