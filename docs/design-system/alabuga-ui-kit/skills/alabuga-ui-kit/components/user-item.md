# UserItem

Export: `UserItem`

Docs: `/components/user-item`

Group: Data Display

Props source: docs

Also exported: `UserItemAvatarPosition`

## When to use

UserItem собирает карточку пользователя из аватара, текстовой информации и набора label-меток, сохраняя единый адаптивный ритм.

## Props

| Prop                        | Type                                      | Default  | Description                                                                                                                      |
| --------------------------- | ----------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `size`                      | "xs" \| "sm" \| "md"                      | `"md"`   | Управляет расстоянием между блоками, размерами текста и масштабом встроенного аватара.                                           |
| `avatarPosition`            | "left" \| "top"                           | `"left"` | Переключает компоновку карточки между горизонтальной и вертикальной.                                                             |
| `children`                  | ReactNode                                 |          | Компонент собирается композиционно через UserItem.Avatar, UserItem.Content, UserItem.Title, UserItem.Subtitle и UserItem.Labels. |
| `UserItem.Avatar`           | src, alt, withBorder, showEditBadge, size |          | Рендерит аватар пользователя и может показывать рамку или badge редактирования.                                                  |
| `UserItem.Content`          | ReactNode                                 |          | Контейнер для текстовой части и дополнительных меток.                                                                            |
| `UserItem.Text`             | ReactNode                                 |          | Опциональная обёртка для title/subtitle, если нужно отделить текстовую группу от label-блоков.                                   |
| `UserItem.Title / Subtitle` | ReactNode                                 |          | Основной и вторичный текст с автоматическим подбором типографики по размеру.                                                     |
| `UserItem.Labels`           | ReactNode                                 |          | Область для тегов или статусов; автоматически передаёт подходящий размер вложенным Label.                                        |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
