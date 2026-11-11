# AccountMenu

Export: `AccountMenu`

Group: Navigation

Props source: types

## When to use

Меню аккаунта в шапке: аватар, роль, язык, тема, logout, список действий.

## Do not use when

Простой аватар без меню — Avatar. Навигация приложения — Sidebar / Header.

## Related

- [header](header.md)
- [avatar](avatar.md)
- [theme-switcher](theme-switcher.md)

## Props

| Prop               | Type                               | Default | Description |
| ------------------ | ---------------------------------- | ------- | ----------- |
| `actionSlot`       | ReactNode                          |         |             |
| `switchersSlot`    | ReactNode                          |         |             |
| `avatarProps`      | Omit<AvatarProps, "size" \| "src"> |         |             |
| `languages`        | SegmentedOption<T>[]               |         |             |
| `language`         | T                                  |         |             |
| `onChangeLanguage` | (value: T) => void                 |         |             |
| `themes`           | SegmentedOption[]                  |         |             |
| `showTheme`        | boolean                            |         |             |
| `src`              | string \| null                     |         |             |
| `fullName`         | string                             |         |             |
| `role`             | string                             |         |             |
| `actions`          | ListItemProps[]                    |         |             |
| `logoutFn`         | () => void                         |         |             |
| `accountMenuProps` | Omit<AccountMenuProps, "trigger">  |         |             |
| `trigger`          | ReactNode                          |         |             |
| `isOpen`           | boolean                            |         |             |
| `setIsOpen`        | Dispatch<SetStateAction<boolean>>  |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
