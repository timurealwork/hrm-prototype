# BarMenu

Export: `BarMenu`

Docs: `/components/bar-menu`

Group: Navigation

Props source: docs

## When to use

Плавающий островок нижней навигации (40px от низа). При нехватке ширины скрытые пункты открываются в Popover.

## Props

| Prop                                              | Type                                    | Default | Description                                                                                          |
| ------------------------------------------------- | --------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `items`                                           | BarMenuItem[]                           |         | Набор пунктов нижней navigation-панели с иконкой и label.                                            |
| `value`                                           | string                                  |         | Текущий выбранный пункт.                                                                             |
| `onSelect`                                        | (value: string) => void                 |         | Колбэк выбора пункта. Если пунктов больше четырёх, бургер открывает панель справа со всеми пунктами. |
| `className`                                       | string                                  |         | Дополнительный класс контейнера (например, absolute в превью).                                       |
| `BarMenuItem.id / label / icon`                   | string / ReactNode / LucideIcon         |         | Базовые поля пункта меню.                                                                            |
| `BarMenuItem.disabled / href / asChild / onClick` | boolean / string / boolean / () => void |         | Опциональные настройки поведения пункта.                                                             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
