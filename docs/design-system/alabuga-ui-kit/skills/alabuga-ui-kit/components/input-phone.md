# InputPhone

Export: `InputPhone`

Docs: `/components/input-phone`

Group: Data Entry

Props source: docs

## When to use

Телефон с маской и форматом.

## Do not use when

Свободный текст — Input.

## Related

- [input](input.md)

## Props

| Prop                                               | Type                          | Default           | Description                                                                                          |
| -------------------------------------------------- | ----------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| `value / defaultValue`                             | string                        |                   | Текущее значение номера. Компонент принимает как пустое значение, так и номер с кодом страны.        |
| `onValueChange`                                    | (value, meta) => void         |                   | Вызывает колбэк после нормализации номера и передает строковое значение вместе с метаданными страны. |
| `country / defaultCountry / countries`             | Country \| Country[]          |                   | Позволяют управлять выбранной страной и ограничивать список доступных кодов.                         |
| `valueFormat`                                      | "international" \| "national" | `"international"` | Определяет, в каком виде `onValueChange` возвращает значение наружу.                                 |
| `showFlagIsland`                                   | boolean                       | `false`           | Переключает альтернативный вариант отображения флага в префиксе.                                     |
| `size / variant / disabled / error`                | Input props                   |                   | Сохраняют поведение базового `Input`: размеры, визуальный стиль и состояния поля.                    |
| `label / hint / hintError / placeholder / onClear` | field props                   |                   | Используются для подписи, подсказки, текста ошибки и очистки введенного номера.                      |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
