# ListItem

Export: `ListItem`

Docs: `/components/list-item`

Group: Data Display

Props source: docs

Also exported: `ListItemVariant`

## When to use

ListItem — интерактивный пункт списка для меню, сайдбаров и селектов. Поддерживает иконки, аватар, чекбокс и суффикс; iconRight использует цвет text/basic/hint и при ховере переходит в text/basic/complementary.

## Props

| Prop                  | Type            | Default   | Description                                                                     |
| --------------------- | --------------- | --------- | ------------------------------------------------------------------------------- |
| `title`               | string          |           | Текст пункта (альтернатива children)                                            |
| `children`            | ReactNode       |           | Кастомный контент пункта (альтернатива title)                                   |
| `size`                | xs, sm, md      | `xs`      | Размер компонента                                                               |
| `variant`             | default, danger | `default` | Визуальный вариант                                                              |
| `selected`            | boolean         | `false`   | Состояние выбора                                                                |
| `checkbox`            | boolean         | `false`   | Показывает чекбокс слева                                                        |
| `leading`             | ReactNode       |           | Слот слева перед checkbox/radio (например DragHandle)                           |
| `radio`               | boolean         | `false`   | Показывает радиокнопку слева                                                    |
| `avatar`              | AvatarProps     |           | Аватар слева от текста                                                          |
| `iconLeft`            | LucideIcon      |           | Иконка слева от текста                                                          |
| `iconRight`           | LucideIcon      |           | Иконка справа от текста                                                         |
| `suffix`              | ReactNode       |           | Дополнительный контент справа перед iconRight                                   |
| `iconOnly`            | boolean         | `false`   | Компактный режим только с иконкой                                               |
| `hideSelectedOutline` | boolean         | `false`   | Скрывает фон выделенного состояния                                              |
| `scaling`             | boolean         | `true`    | Включает scale-анимацию при взаимодействии                                      |
| `wrapText`            | boolean         | `true`    | Переносит длинный текст на следующую строку. При `false` обрезает в одну строку |
| `disabled`            | boolean         | `false`   | Неактивное состояние                                                            |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
