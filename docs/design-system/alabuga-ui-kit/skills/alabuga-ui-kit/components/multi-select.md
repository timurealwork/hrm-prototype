# MultiSelect

Export: `MultiSelect`

Docs: `/components/multi-select`

Group: Data Entry

Props source: docs

## When to use

Несколько значений из списка опций.

## Do not use when

Один выбор — Select. Редактируемые теги — MultiTag / InputTag.

## Related

- [select](select.md)
- [multi-tag](multi-tag.md)

## Props

| Prop                                                              | Type                                                             | Default           | Description                                                                                           |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| `options`                                                         | MultiSelectOption<T>[]                                           |                   | Список доступных опций: value (string, number или null), label, icon и disabled                       |
| `value / defaultValue`                                            | T[]                                                              |                   | Выбранные значения. Поддерживаются controlled и uncontrolled режимы                                   |
| `onValueChange`                                                   | (value: T[] \| "all") => void                                    |                   | Вызывается при изменении выбора. При returnAll=true может вернуть "all"                               |
| `onClear`                                                         | () => void                                                       |                   | Кастомный обработчик очистки. В controlled-режиме должен сам сбросить value                           |
| `label / hint / hintError`                                        | ReactNode \| string                                              |                   | Подписи и подсказки поля                                                                              |
| `placeholder`                                                     | string                                                           | `Select items...` | Текст, который отображается без выбранных значений                                                    |
| `selectedLabel`                                                   | string                                                           | `Выбрано строк:`  | Текст рядом со счётчиком выбранных значений                                                           |
| `size`                                                            | xs, sm, md                                                       | `md`              | Размер компонента                                                                                     |
| `search / searchValue / onSearchChange`                           | boolean / string / (value: string) => void                       |                   | Встроенный поиск по опциям (только без children)                                                      |
| `selectAll / selectAllLabel`                                      | boolean / string                                                 |                   | Показывает пункт выбора всех опций в выпадающем списке                                                |
| `returnAll`                                                       | boolean                                                          | `false`           | Если все опции выбраны, onValueChange получает "all" вместо полного массива                           |
| `clearable`                                                       | boolean                                                          | `false`           | Разрешает очистку выбранных значений                                                                  |
| `disabled / error / required`                                     | boolean                                                          |                   | Состояния недоступности, ошибки и обязательности поля                                                 |
| `open / defaultOpen / onOpenChange`                               | boolean / boolean / (open: boolean) => void                      |                   | Управление открытым состоянием выпадающего списка                                                     |
| `renderValue`                                                     | (selected: MultiSelectOption<T>[]) => ReactNode                  |                   | Кастомный рендер выбранного значения                                                                  |
| `renderItem`                                                      | (option, state: { selected: boolean }) => ReactNode              |                   | Кастомный рендер пункта списка                                                                        |
| `matchTriggerWidth / maxHeight`                                   | boolean / number \| available                                    |                   | Ширина и максимальная высота выпадающего списка                                                       |
| `onScrollEnd / scrollEndOffset`                                   | () => void / number                                              |                   | Обработчик дозагрузки при скролле к концу списка                                                      |
| `isLoading / hasMore`                                             | boolean                                                          |                   | Состояния ленивой подгрузки опций                                                                     |
| `side / sideOffset / align`                                       | top \| bottom \| left \| right / number / start \| center \| end |                   | Позиционирование выпадающего списка                                                                   |
| `children`                                                        | ReactNode                                                        |                   | Кастомная композиция через MultiSelectTrigger, MultiSelectValue, MultiSelectContent и MultiSelectItem |
| `className / triggerClassName / contentClassName / itemClassName` | string                                                           |                   | Классы для внешней обертки, триггера, списка и пунктов                                                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
