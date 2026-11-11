# Header

Export: `Header`

Docs: `/components/header`

Group: Navigation

Props source: docs

## When to use

Header — верхняя шапка приложения: логотип, меню, центральный слот (табы) и правые действия (topSlot, уведомления, AccountMenu).

## Related

- [header-inside](header-inside.md)
- [account-menu](account-menu.md)
- [sidebar](sidebar.md)

## Props

| Prop                  | Type                              | Default       | Description                                                      |
| --------------------- | --------------------------------- | ------------- | ---------------------------------------------------------------- |
| `logo`                | ReactNode                         |               | Кастомный логотип. По умолчанию используется логотип библиотеки. |
| `title`               | ReactNode                         | `"платформа"` | Текст рядом с логотипом.                                         |
| `children`            | ReactNode                         |               | Контент в центральной зоне (например TabsOverflow).              |
| `topSlot`             | ReactNode                         |               | Слот в правой части хедера (перед уведомлениями и AccountMenu).  |
| `showMenuButton`      | boolean                           | `true`        | Показать кнопку меню слева от логотипа.                          |
| `menuItems`           | MenuItem[]                        |               | Пункты выпадающего меню кнопки Menu (key, label, onClick).       |
| `onMenuClick`         | () => void                        |               | Колбэк клика по кнопке меню (если menuItems не переданы).        |
| `showNotification`    | boolean                           | `true`        | Показать кнопку уведомлений.                                     |
| `onNotificationClick` | () => void                        |               | Колбэк клика по кнопке уведомлений.                              |
| `accountMenuProps`    | Omit<AccountMenuProps, "trigger"> |               | Пропсы AccountMenu в правой части хедера.                        |
| `className`           | string                            |               | Дополнительные классы корневого контейнера.                      |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
