# IconButton

Export: `IconButton`

Docs: `/components/icon-button`

Group: UI Kit

Props source: docs

## When to use

Квадратная кнопка-иконка (toolbar, табличные действия, compact controls).

## Do not use when

Кнопка с текстом — Button. Для icon-only у Button есть iconOnly, но предпочтителен IconButton.

## Related

- [button](button.md)
- [close-btn](close-btn.md)

## Props

| Prop                 | Type                                                    | Default | Description                       |
| -------------------- | ------------------------------------------------------- | ------- | --------------------------------- |
| `icon`               | LucideIcon                                              |         | Иконка кнопки                     |
| `type`               | flat, ghost, icon                                       |         | Визуальный стиль кнопки           |
| `color`              | brand, danger, positive, action, warning, info, inverse |         | Цветовая схема компонента         |
| `size`               | xs, sm, md                                              |         | Размер кнопки                     |
| `showBadge`          | boolean                                                 | `false` | Показывает бейдж поверх иконки    |
| `rounded / disabled` | boolean                                                 |         | Скругление и неактивное состояние |

## Example

```tsx
import { IconButton, IconButtonType, Color, Size } from "@games-alabuga/ui-kit";
import { Settings } from "lucide-react";

<IconButton
  icon={Settings}
  type={IconButtonType.flat}
  color={Color.Brand}
  size={Size.Sm}
/>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
