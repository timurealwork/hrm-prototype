# MultiTag

Export: `MultiTag`

Docs: `/components/multi-tag`

Group: Data Entry

Props source: docs

## When to use

Набор тегов из известных опций.

## Do not use when

Свободный ввод тегов — InputTag. Опции без тегового UI — MultiSelect.

## Related

- [input-tag](input-tag.md)
- [multi-select](multi-select.md)

## Props

| Prop                                              | Type                          | Default       | Description                                                                               |
| ------------------------------------------------- | ----------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| `options`                                         | MultiTagOption<T>[]           |               | Список доступных опций: value (string, number или null), label, icon и disabled           |
| `value / defaultValue`                            | T[]                           |               | Выбранные значения. Поддерживаются controlled и uncontrolled режимы                       |
| `onChange`                                        | (value: T[] \| "all") => void |               | Вызывается при изменении выбора. При returnAll=true может вернуть "all"                   |
| `onClear`                                         | () => void                    |               | Кастомный обработчик очистки. В controlled-режиме должен сам сбросить value               |
| `label / hint / hintError`                        | ReactNode \| string           |               | Подписи и подсказки поля                                                                  |
| `placeholder`                                     | string                        | `Выберите...` | Текст, который отображается без выбранных значений                                        |
| `size`                                            | xs, sm, md                    | `md`          | Размер компонента                                                                         |
| `selectAll / selectAllLabel`                      | boolean / string              |               | Показывает пункт выбора всех опций в выпадающем списке                                    |
| `returnAll`                                       | boolean                       | `false`       | Если все опции выбраны, onChange получает "all" вместо полного массива                    |
| `clearable`                                       | boolean                       | `false`       | Разрешает очистку выбранных значений                                                      |
| `disabled / error / required`                     | boolean                       |               | Состояния недоступности, ошибки и обязательности поля                                     |
| `maxVisibleRows`                                  | number                        | `4`           | Максимальное число видимых строк с тегами в триггере                                      |
| `matchTriggerWidth / maxHeight`                   | boolean / number \| available |               | Ширина и максимальная высота выпадающего списка                                           |
| `onScrollEnd / scrollEndOffset`                   | () => void / number           |               | Обработчик дозагрузки при скролле к концу списка                                          |
| `isLoading / hasMore`                             | boolean                       |               | Состояния ленивой подгрузки опций                                                         |
| `children`                                        | ReactNode                     |               | Кастомная композиция через MultiTagTrigger, MultiTagValue, MultiTagContent и MultiTagItem |
| `className / triggerClassName / contentClassName` | string                        |               | Классы для внешней обертки, триггера и списка                                             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
