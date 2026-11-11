# InsideSidebar

Export: `InsideSidebar`

Docs: `/components/inside-sidebar`

Group: Navigation

Props source: docs

## When to use

InsideSidebar формирует внутреннюю боковую панель раздела: отдельный заголовок, верхний slot с фильтрами, основной контент и нижние действия.

## Props

| Prop               | Type      | Default | Description                                  |
| ------------------ | --------- | ------- | -------------------------------------------- |
| `title`            | ReactNode |         | Заголовок верхней части сайдбара.            |
| `actionSlot`       | ReactNode |         | Контейнер действий в правой части заголовка. |
| `headSlot`         | ReactNode |         | Верхний дополнительный блок под заголовком.  |
| `slotContent`      | ReactNode |         | Основная scrollable-зона контента.           |
| `bottomSlotAction` | ReactNode |         | Нижняя панель действий (обычно кнопки).      |
| `className`        | string    |         | Дополнительные классы корневого контейнера.  |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
