# StepBar

Export: `StepBar`

Docs: `/components/step-bar`

Group: Navigation

Props source: docs

Also exported: `useStepBar`

## When to use

StepBar используется для поэтапных сценариев: регистрация, формы мастеров и процессы подтверждения. Компонент поддерживает ручной выбор шага, переходы next/prev, состояния error/success и опциональную кнопку финального действия на последнем шаге.

## Props

| Prop                               | Type                                            | Default  | Description                                                                              |
| ---------------------------------- | ----------------------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `items`                            | StepBarItem<T>[]                                |          | Список шагов для отображения и навигации                                                 |
| `active`                           | T                                               |          | Идентификатор активного шага в controlled-режиме                                         |
| `defaultActive`                    | T                                               |          | Начальный шаг в uncontrolled-режиме                                                      |
| `onChangeStep`                     | (step: T) => void                               |          | Колбэк изменения шага (опционален в uncontrolled-режиме)                                 |
| `onStepTransition`                 | ({ previousStep, nextStep, direction }) => void |          | Колбэк перехода между шагами с метаданными направления (forward/backward/same)           |
| `onClickSuccessButton`             | () => void                                      |          | Обработчик кнопки завершения на последнем шаге                                           |
| `successButtonText`                | string                                          | `Готово` | Текст кнопки завершения                                                                  |
| `loadingPrev`                      | boolean                                         | `false`  | Состояние загрузки кнопки назад: спиннер внутри кнопки, вся навигация заблокирована      |
| `loadingNext`                      | boolean                                         | `false`  | Состояние загрузки кнопки вперёд: спиннер внутри кнопки, вся навигация заблокирована     |
| `loadingSuccess`                   | boolean                                         | `false`  | Состояние загрузки кнопки завершения: спиннер внутри кнопки, вся навигация заблокирована |
| `className`                        | string                                          |          | Дополнительные классы для корневого контейнера                                           |
| `StepBarItem.id`                   | string \| number                                |          | Уникальный идентификатор шага                                                            |
| `StepBarItem.label`                | ReactNode                                       |          | Отображаемое имя шага                                                                    |
| `StepBarItem.disabled`             | boolean                                         | `false`  | Блокирует выбор шага и исключает его из next/prev                                        |
| `StepBarItem.leftIcon / rightIcon` | LucideIcon                                      |          | Иконка слева и справа от названия шага                                                   |
| `StepBarItem.type`                 | successful \| error                             |          | Визуальный статус шага (успех или ошибка)                                                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
