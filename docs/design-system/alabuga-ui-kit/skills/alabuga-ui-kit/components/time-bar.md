# TimeBar

Export: `TimeBar`

Docs: `/components/time-bar`

Group: Data Display

Props source: docs

## When to use

TimeBar предоставляет вертикальный выбор часов, минут и секунд с настраиваемым футером и режимом controlled/uncontrolled.

## Props

| Prop                                | Type                       | Default | Description                                                                                             |
| ----------------------------------- | -------------------------- | ------- | ------------------------------------------------------------------------------------------------------- |
| `value / defaultValue`              | TimeValue                  |         | Текущее значение времени в формате { hours, minutes, seconds } для controlled и uncontrolled сценариев. |
| `onChange`                          | (value: TimeValue) => void |         | Вызывается при прокрутке колонок и изменении выбранного времени.                                        |
| `onConfirm`                         | (value: TimeValue) => void |         | Колбэк подтверждения, который получает итоговое выбранное время.                                        |
| `showSeconds`                       | boolean                    | `true`  | Показывает или скрывает третью колонку секунд.                                                          |
| `use24Hour`                         | boolean                    | `true`  | Переключает формат часов между 24- и 12-часовым режимом.                                                |
| `showNowButton / showConfirmButton` | boolean                    | `true`  | Управляет видимостью штатных кнопок в футере компонента.                                                |
| `nowButtonText / confirmButtonText` | string                     |         | Позволяет переопределить подписи кнопок футера.                                                         |
| `columnsFillHeight`                 | boolean                    | `false` | Растягивает колонки на всю доступную высоту контейнера, если компонент встроен в высокий layout.        |
| `disabled`                          | boolean                    | `false` | Полностью блокирует взаимодействие с колонками и кнопками.                                              |
| `footerSlot`                        | ReactNode                  |         | Позволяет заменить стандартный футер собственным содержимым.                                            |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
