# ButtonDrop

Export: `ButtonDrop`

Group: UI Kit

Props source: types

## When to use

Кнопка, которая открывает меню выбора или список действий (dropdown).

## Do not use when

Один выбор из формы — Select. Произвольное меню у строки — ActionPopover. Кнопка без меню — Button.

## Related

- [button](button.md)
- [select](select.md)
- [action-popover](action-popover.md)

## Props

| Prop                | Type                    | Default | Description |
| ------------------- | ----------------------- | ------- | ----------- |
| `iconLeft`          | LucideIcon              |         |             |
| `value`             | T                       |         |             |
| `onChange`          | (value: T) => void      |         |             |
| `items`             | ButtonDropItem<T>[]     |         |             |
| `placeholder`       | string                  |         |             |
| `color`             | Color                   |         |             |
| `type`              | Type                    |         |             |
| `size`              | Size                    |         |             |
| `disabled`          | boolean                 |         |             |
| `open`              | boolean                 |         |             |
| `onOpenChange`      | (open: boolean) => void |         |             |
| `hideChevron`       | boolean                 |         |             |
| `iconOnly`          | boolean                 |         |             |
| `className`         | string                  |         |             |
| `contentClassName`  | string                  |         |             |
| `matchTriggerWidth` | boolean                 |         |             |
| `onCloseAutoFocus`  | (event: Event) => void  |         |             |

## Example

```tsx
import { ButtonDrop, Color, Size, Type } from "@games-alabuga/ui-kit";

<ButtonDrop
  type={Type.Outline}
  color={Color.Brand}
  size={Size.Sm}
  items={[{ label: "Редактировать", value: "edit" }]}
/>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
