# PinInput

Export: `PinInput`

Docs: `/components/pin-input`

Group: Data Entry

Props source: docs

Also exported: `PinInputType`

## When to use

OTP / код подтверждения из нескольких ячеек.

## Do not use when

Обычная строка — Input.

## Related

- [input](input.md)

## Props

| Prop                           | Type                                  | Default     | Description                                                                                                    |
| ------------------------------ | ------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `value`                        | string                                |             | Контролируемое значение одной ячейки. Компонент принимает только одну цифру.                                   |
| `onChange`                     | (value: string) => void               |             | Вызывается при каждом изменении значения и подходит для сборки OTP- или PIN-цепочек.                           |
| `onComplete`                   | (value: string) => void               |             | Срабатывает, когда ячейка получила допустимое значение. Удобно для автоматического перехода к следующему полю. |
| `type`                         | "default" \| "masked"                 | `"default"` | Переключает обычный режим показа цифры и замаскированный вариант для PIN-кодов.                                |
| `size`                         | "xs" \| "sm" \| "md"                  | `"md"`      | Определяет размер ячейки ввода.                                                                                |
| `error / disabled / autoFocus` | boolean                               |             | Управляют ошибочным состоянием, блокировкой ввода и фокусом на первом рендере.                                 |
| `input props`                  | InputHTMLAttributes<HTMLInputElement> |             | Компонент также принимает стандартные HTML-атрибуты поля, например `onKeyDown` или `data-*`.                   |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
