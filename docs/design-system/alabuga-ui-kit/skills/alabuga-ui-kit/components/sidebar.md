# Sidebar

Export: `Sidebar`

Docs: `/components/sidebar`

Group: Navigation

Props source: docs

## When to use

Sidebar строит основную вертикальную навигацию приложения, поддерживает collapsed-режим, disabled-пункты, action-зону и mobile-поведение через side menu.

## Props

| Prop               | Type                            | Default  | Description                                            |
| ------------------ | ------------------------------- | -------- | ------------------------------------------------------ |
| `items`            | SidebarItem[]                   |          | Коллекция навигационных пунктов с id, иконкой и label. |
| `title`            | ReactNode                       |          | Заголовок в шапке сайдбара.                            |
| `defaultCollapsed` | boolean                         | `false`  | Начальное состояние (развернут/свернут).               |
| `activeItemId`     | string                          |          | ID активного пункта для controlled-подсветки.          |
| `onItemClick`      | (itemId: string) => void        |          | Колбэк выбора пункта навигации.                        |
| `action`           | SidebarAction                   |          | Кнопка действия в нижней части сайдбара.               |
| `type`             | "main" \| "inside" \| "process" | `"main"` | Тип mobile-trigger кнопки.                             |
| `className`        | string                          |          | Дополнительные классы корневого контейнера.            |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
