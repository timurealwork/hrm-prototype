# Tag

Export: `Tag`

Docs: `/components/tag`

Group: UI Kit

Props source: docs

## When to use

Tag используется для отображения выбранных значений, сущностей и фильтров в компактном виде.

## Props

| Prop          | Type        | Default | Description                                      |
| ------------- | ----------- | ------- | ------------------------------------------------ |
| `size`        | xs, sm, md  |         | Размер тега                                      |
| `leftContent` | ReactNode   |         | Контент слева от текста, например иконка         |
| `avatar`      | AvatarProps |         | Аватар вместо leftContent                        |
| `onClose`     | () => void  |         | Показывает кнопку закрытия и обработчик удаления |
| `error`       | boolean     | `false` | Состояние ошибки                                 |
| `disabled`    | boolean     | `false` | Неактивное состояние                             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
