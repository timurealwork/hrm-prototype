# Text

Export: `Text`

Docs: `/components/text`

Group: UI Kit

Props source: docs

Also exported: `TextVariant`, `TextWeight`, `TextColor`, `TextShade`, `TextAlign`, `TextOverflow`, `TextDecoration`

## When to use

Типографика дизайн-системы вместо сырых h1/p с произвольными классами.

## Do not use when

Интерактивные контролы. Для подписи поля — Label / FieldLabel.

## Related

- [label](label.md)
- [field](field.md)

## Props

| Prop                | Type                   | Default              | Description                                                                                                                                                            |
| ------------------- | ---------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `children`          | ReactNode              |                      | Текстовое содержимое компонента.                                                                                                                                       |
| `as`                | ElementType            | `"span"`             | Позволяет выбрать HTML-элемент для рендера текста.                                                                                                                     |
| `variant`           | TextVariant            |                      | Типографический пресет (`TextVariant.B1`, `TextVariant.H2` и т.д.). Категория определяется автоматически: `b*` — body, `c*` — caption, `d*` — display, `h*` — heading. |
| `weight`            | TextWeight             | `TextWeight.Regular` | Толщина шрифта (`TextWeight.Regular`, `TextWeight.Bold` и т.д.).                                                                                                       |
| `color`             | TextColor              |                      | Цветовая категория текста (`TextColor.Basic`, `TextColor.Brand` и т.д.).                                                                                               |
| `shade`             | TextShade              |                      | Оттенок цвета (`TextShade.Primary`, `TextShade.Heavy` и т.д.). Для `TextColor.Basic` по умолчанию `secondary`, для остальных — `heavy`.                                |
| `align`             | TextAlign              |                      | Горизонтальное выравнивание текста внутри родителя (`TextAlign.Start`, `TextAlign.Center`, `TextAlign.End`). Применяется только если проп передан.                     |
| `overflow`          | TextOverflow           |                      | Перенос и обрезка текста: `word`, `char`, `syllable` (зависит от `lang`/браузера), `truncate` (нужна ширина контейнера), `nowrap`.                                     |
| `decoration`        | TextDecoration         |                      | Линия текста: `underline`, `overline`, `line-through`, `none`.                                                                                                         |
| `className / style` | string / CSSProperties |                      | Позволяют донастроить внешний вид поверх встроенных стилей.                                                                                                            |

## Example

```tsx
import { Text, TextVariant, TextColor, TextShade } from "@games-alabuga/ui-kit";

<Text
  as="p"
  variant={TextVariant.B2}
  color={TextColor.Basic}
  shade={TextShade.Secondary}
>
  Подпись
</Text>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
