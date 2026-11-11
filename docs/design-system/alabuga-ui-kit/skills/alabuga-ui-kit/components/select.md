# Select

Export: `Select`

Docs: `/components/select`

Group: Data Entry

Props source: docs

Also exported: `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`

## When to use

Один выбор из списка опций.

## Do not use when

Несколько значений — MultiSelect. Теги — MultiTag. Меню действий у кнопки — ButtonDrop / ActionPopover.

## Related

- [multi-select](multi-select.md)
- [multi-tag](multi-tag.md)
- [button-drop](button-drop.md)

## Props

| Prop                                                              | Type                                                             | Default     | Description                                                                        |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `options`                                                         | SelectOption<TValue>[]                                           |             | Список доступных опций: value (string, number или null), label, icon и disabled    |
| `value`                                                           | TValue \| null                                                   |             | Управляемое значение. null — пустой селект или выбранная опция со value: null      |
| `defaultValue`                                                    | TValue \| null                                                   |             | Начальное значение для неуправляемого режима                                       |
| `onValueChange`                                                   | (value: TValue \| null) => void                                  |             | Вызывается при выборе опции и при очистке, если не передан onClear                 |
| `onClear`                                                         | () => void                                                       |             | Кастомный обработчик очистки. В controlled-режиме должен сам сбросить value в null |
| `label / hint / hintError`                                        | ReactNode \| string                                              |             | Подписи и подсказки поля                                                           |
| `placeholder`                                                     | string                                                           | `Select...` | Текст, который отображается без выбранного значения                                |
| `size`                                                            | xs, sm, md                                                       | `md`        | Размер селекта                                                                     |
| `clearable`                                                       | boolean                                                          | `true`      | Разрешает очистку значения                                                         |
| `disabled / error`                                                | boolean                                                          |             | Состояния недоступности и ошибки                                                   |
| `open / defaultOpen / onOpenChange`                               | boolean / boolean / (open: boolean) => void                      |             | Управление открытым состоянием выпадающего списка                                  |
| `renderValue`                                                     | (selected?: SelectOption<TValue>) => ReactNode                   |             | Кастомный рендер выбранного значения                                               |
| `renderItem`                                                      | (option, state: { selected: boolean }) => ReactNode              |             | Кастомный рендер пункта списка                                                     |
| `children`                                                        | ReactNode                                                        |             | Кастомная композиция через SelectTrigger, SelectValue, SelectContent и SelectItem  |
| `matchTriggerWidth / maxHeight`                                   | boolean / number \| available                                    |             | Ширина и максимальная высота выпадающего списка                                    |
| `onScrollEnd / scrollEndOffset`                                   | () => void / number                                              |             | Обработчик дозагрузки при скролле к концу списка                                   |
| `side / sideOffset / align`                                       | top \| bottom \| left \| right / number / start \| center \| end |             | Позиционирование выпадающего списка                                                |
| `name / required`                                                 | string / boolean                                                 |             | Параметры hidden input для использования в формах                                  |
| `className / triggerClassName / contentClassName / itemClassName` | string                                                           |             | Классы для внешней обертки, триггера, списка и пунктов                             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
