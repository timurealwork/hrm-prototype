# HeaderInside

Export: `HeaderInside`

Docs: `/components/header-inside`

Group: Navigation

Props source: docs

## When to use

HeaderInside — внутренний хедер раздела: кнопка «Назад», заголовок/подзаголовок, опциональное изображение, action-кнопка и правые действия.

## Props

| Prop                  | Type                              | Default | Description                                                                                                  |
| --------------------- | --------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| `title`               | ReactNode                         |         | Основной заголовок страницы.                                                                                 |
| `subtitle`            | ReactNode                         |         | Подзаголовок под title.                                                                                      |
| `imageSrc`            | string                            |         | URL изображения слева от заголовка.                                                                          |
| `children`            | ReactNode                         |         | Контент в центральной зоне (например TabsOverflow). На мобиле уходит во вторую строку.                       |
| `topSlot`             | ReactNode                         |         | Слот в правой части хедера (перед уведомлениями и AccountMenu). На мобиле остаётся сверху и не уезжает вниз. |
| `onBackClick`         | () => void                        |         | Колбэк клика по кнопке «Назад».                                                                              |
| `showActionButton`    | boolean                           | `true`  | Показать кнопку действия рядом с заголовком.                                                                 |
| `actionIcon`          | LucideIcon                        |         | Иконка для кнопки действия (iconOnly flat brand).                                                            |
| `onActionClick`       | () => void                        |         | Колбэк клика по кнопке действия.                                                                             |
| `showNotification`    | boolean                           | `true`  | Показать кнопку уведомлений.                                                                                 |
| `onNotificationClick` | () => void                        |         | Колбэк клика по кнопке уведомлений.                                                                          |
| `accountMenuProps`    | Omit<AccountMenuProps, "trigger"> |         | Пропсы AccountMenu в правой части хедера.                                                                    |
| `className`           | string                            |         | Дополнительные классы корневого контейнера.                                                                  |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
