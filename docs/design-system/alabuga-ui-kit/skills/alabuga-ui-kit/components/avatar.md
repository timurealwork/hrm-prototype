# Avatar

Export: `Avatar`

Docs: `/components/avatar`

Group: UI Kit

Props source: docs

## When to use

Avatar отображает пользователя через изображение, инициалы или fallback-иконку и поддерживает режим редактирования.

## Related

- [icon-avatar](icon-avatar.md)
- [user-item](user-item.md)

## Props

| Prop            | Type    | Default | Description                               |
| --------------- | ------- | ------- | ----------------------------------------- |
| `size`          | number  |         | Размер аватара в пикселях                 |
| `src / alt`     | string  |         | URL изображения и альтернативный текст    |
| `initials`      | string  |         | Инициалы, если изображение не загрузилось |
| `withBorder`    | boolean | `false` | Отображение рамки вокруг аватара          |
| `showEditBadge` | boolean | `false` | Показывает badge редактирования           |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
