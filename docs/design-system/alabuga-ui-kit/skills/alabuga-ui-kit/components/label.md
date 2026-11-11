# Label

Export: `Label`

Docs: `/components/label`

Group: UI Kit

Props source: docs

## When to use

Подпись к полю или бейдж-лейбл.

## Do not use when

Абзац текста — Text. Обёртка поля с hint/error — FieldLabel / FieldWrapper. Чип-фильтр — Chips / Tag.

## Related

- [text](text.md)
- [field](field.md)
- [tag](tag.md)
- [chips](chips.md)

## Props

| Prop                              | Type                                                    | Default | Description                                     |
| --------------------------------- | ------------------------------------------------------- | ------- | ----------------------------------------------- |
| `type`                            | fill, outline, flat, text                               |         | Отвечает за визуальный стиль компонента         |
| `color`                           | brand, danger, positive, action, warning, info, inverse |         | Задает цветовую схему                           |
| `size`                            | xs, sm, md                                              |         | Размер компонента                               |
| `iconLeft / iconRight / iconOnly` | LucideIcon                                              |         | Добавляет иконки слева/справа или только иконку |
| `rounded`                         | boolean                                                 | `false` | Скругляет компонент, где это поддерживается     |
| `disabled`                        | boolean                                                 | `false` | Неактивное состояние                            |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
