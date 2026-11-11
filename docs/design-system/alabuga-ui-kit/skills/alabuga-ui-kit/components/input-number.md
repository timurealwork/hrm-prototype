# InputNumber

Export: `InputNumber`

Docs: `/components/input-number`

Group: Data Entry

Props source: docs

Also exported: `InputNumberCompact`

## When to use

Числовой ввод со степперами / compact-вариантом.

## Do not use when

Свободный текст — Input. Диапазон в таблице — Table numberRange filter.

## Related

- [input](input.md)

## Props

| Prop                                   | Type                                 | Default | Description                                                                  |
| -------------------------------------- | ------------------------------------ | ------- | ---------------------------------------------------------------------------- |
| `value`                                | number \| undefined                  |         | Контролируемое числовое значение поля.                                       |
| `onChange`                             | (value: number \| undefined) => void |         | Вызывается при вводе, очистке и изменении через stepper.                     |
| `min / max / step`                     | number                               |         | Ограничивают диапазон и шаг изменения значения.                              |
| `size`                                 | "xs" \| "sm" \| "md"                 | `"md"`  | Размер поля ввода и stepper-кнопок.                                          |
| `error / disabled / clearable`         | boolean                              |         | Управляют визуальным состоянием поля, блокировкой и наличием кнопки очистки. |
| `label / hint / hintError / required`  | field props                          |         | Свойства из базового поля для подписи, подсказки и ошибок.                   |
| `inputClassName / className / onClear` | string / () => void                  |         | Тонкая настройка внешнего вида input и обработчик очистки значения.          |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
