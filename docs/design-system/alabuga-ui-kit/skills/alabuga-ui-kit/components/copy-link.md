# CopyLink

Export: `CopyLink`

Docs: `/components/copy-link`

Group: UI Kit

Props source: docs

## When to use

Скопировать URL или строку в буфер с готовым UI.

## Do not use when

Обычное действие без копирования — Button.

## Related

- [button](button.md)

## Props

| Prop                        | Type                                               | Default               | Description                                                |
| --------------------------- | -------------------------------------------------- | --------------------- | ---------------------------------------------------------- |
| `value`                     | string                                             |                       | Строка, которая будет скопирована в буфер обмена при клике |
| `defaultText`               | ReactNode                                          | `"Копировать ссылку"` | Текст кнопки в исходном состоянии                          |
| `successText`               | ReactNode                                          | `"Скопировано"`       | Текст кнопки после успешного копирования                   |
| `icon`                      | LucideIcon                                         |                       | Кастомная иконка для исходного состояния                   |
| `successIcon`               | LucideIcon                                         | `Check`               | Иконка состояния после успешного копирования               |
| `successDuration`           | number                                             | `2000`                | Длительность success-состояния в миллисекундах             |
| `size / disabled / scaling` | Size / boolean / boolean                           |                       | Базовые настройки кнопки, пробрасываемые в Button          |
| `onCopy / onCopyError`      | (value: string) => void / (error: unknown) => void |                       | Колбэки успешного и неуспешного копирования                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
