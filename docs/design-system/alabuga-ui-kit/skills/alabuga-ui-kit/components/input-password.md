# InputPassword

Export: `InputPassword`

Docs: `/components/input-password`

Group: Data Entry

Props source: docs

## When to use

Пароль с hide/show.

## Do not use when

Обычный текст — Input.

## Related

- [input](input.md)

## Props

| Prop                                     | Type                                 | Default | Description                                                                               |
| ---------------------------------------- | ------------------------------------ | ------- | ----------------------------------------------------------------------------------------- |
| `value`                                  | string                               |         | Контролируемое значение поля пароля.                                                      |
| `onChange`                               | ChangeEventHandler<HTMLInputElement> |         | Обработчик ввода для контролируемого сценария.                                            |
| `showPasswordByDefault`                  | boolean                              | `false` | Открывает пароль в текстовом виде при первом рендере компонента.                          |
| `size`                                   | "xs" \| "sm" \| "md"                 | `"md"`  | Размер поля ввода и кнопки переключения видимости.                                        |
| `disabled / error`                       | boolean                              |         | Управляют блокировкой и ошибочным состоянием поля.                                        |
| `label / hint / hintError / placeholder` | field props                          |         | Унаследованы от Input и используются для подсказок, подписи и placeholder-текста.         |
| `iconLeft / suffix / inputClassName`     | Input props                          |         | Дополнительные настройки базового Input. Кнопка показа пароля подключается автоматически. |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
