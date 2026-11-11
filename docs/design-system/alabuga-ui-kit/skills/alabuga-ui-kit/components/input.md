# Input

Export: `Input`

Docs: `/components/input`

Group: Data Entry

Props source: docs

Also exported: `InputVariant`

## When to use

Короткий текст: email, имя, поиск, однострочное поле с label/hint/иконками.

## Do not use when

Число — InputNumber. Пароль — InputPassword. Телефон — InputPhone. Длинный текст — TextArea. Теги — InputTag / MultiTag. Поиск с подсказками — SearchAutocomplete. Чат — InputMessage.

## Related

- [input-number](input-number.md)
- [input-password](input-password.md)
- [text-area](text-area.md)
- [input-phone](input-phone.md)
- [search-autocomplete](search-autocomplete.md)
- [input-message](input-message.md)

## Props

| Prop                          | Type                                  | Default   | Description                                                  |
| ----------------------------- | ------------------------------------- | --------- | ------------------------------------------------------------ |
| `value / defaultValue`        | string \| number \| readonly string[] |           | Управляемое или начальное значение поля                      |
| `onChange`                    | ChangeEventHandler<HTMLInputElement>  |           | Вызывается при изменении значения                            |
| `label / hint / hintError`    | ReactNode \| string                   |           | Подпись, обычная подсказка и текст ошибки                    |
| `size`                        | xs, sm, md                            | `md`      | Размер поля                                                  |
| `variant`                     | default, clear                        | `default` | Визуальный вариант поля                                      |
| `error / disabled / required` | boolean                               |           | Состояния ошибки, недоступности и обязательности поля        |
| `iconLeft / iconRight`        | LucideIcon                            |           | Иконки слева и справа от нативного input                     |
| `prefix / suffix`             | ReactNode                             |           | Текстовые или кастомные слоты до и после значения            |
| `count / maxCount`            | number                                |           | Счетчик символов и максимальная длина значения               |
| `clearable / onClear`         | boolean / () => void                  | `true`    | Показывает кнопку очистки и позволяет переопределить очистку |
| `className / inputClassName`  | string                                |           | Классы для обертки и нативного input                         |

## Example

```tsx
import { Input } from "@games-alabuga/ui-kit";

<Input label="Email" placeholder="mail@alabuga.ru" />;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
