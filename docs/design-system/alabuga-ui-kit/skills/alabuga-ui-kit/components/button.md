# Button

Export: `Button`

Docs: `/components/button`

Group: UI Kit

Props source: docs

## When to use

Триггер действия, submit, ссылка через asChild, кнопка с текстом и опциональными иконками.

## Do not use when

Только иконка без текста — IconButton. Меню действий — ButtonDrop или ActionPopover. Закрытие оверлея — CloseBtn.

## Related

- [icon-button](icon-button.md)
- [button-drop](button-drop.md)
- [copy-link](copy-link.md)

## Props

| Prop           | Type                                                                                   | Default  | Description                                                     |
| -------------- | -------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------- |
| `type`         | Fill, Outline, Ghost, Flat                                                             |          | Отвечает за тип визуального отображения компонента              |
| `color`        | Brand, Danger, Positive, Action, Warning, Info, Secondary, ContrastLight, ContrastDark |          | Отвечает за цветовую палитру компонента                         |
| `size`         | Xs, Sm, Md                                                                             |          | Размер кнопки                                                   |
| `loading`      | boolean                                                                                | `false`  | Состояние загрузки — показывает спиннер, сохраняя размер кнопки |
| `disabled`     | boolean                                                                                | `false`  | Отключить кнопку (независимо от loading)                        |
| `iconLeft`     | LucideIcon                                                                             |          | Иконка слева от текста                                          |
| `iconRight`    | LucideIcon                                                                             |          | Иконка справа от текста                                         |
| `iconOnly`     | LucideIcon                                                                             |          | Иконка для режима «только иконка» (скрывает текст)              |
| `count`        | number                                                                                 |          | Значение каунтера (бейдж в правом верхнем углу)                 |
| `counterColor` | Accent, Neutral, White                                                                 | `accent` | Цвет каунтера                                                   |
| `scaling`      | boolean                                                                                | `true`   | Анимация при нажатии                                            |
| `htmlType`     | button, submit, reset                                                                  | `button` | HTML-тип элемента                                               |

## Example

```tsx
import { Button, Color, Size, Type } from "@games-alabuga/ui-kit";
import { Plus } from "lucide-react";

<Button type={Type.Fill} color={Color.Brand} size={Size.Xs} iconLeft={Plus}>
  Сохранить
</Button>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
