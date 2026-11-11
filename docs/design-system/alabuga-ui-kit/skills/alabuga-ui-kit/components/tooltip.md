# Tooltip

Export: `Tooltip`

Docs: `/components/tooltip`

Group: Feedback

Props source: docs

Also exported: `TooltipTrigger`, `TooltipContent`, `TooltipSurface`

## When to use

Короткая подсказка при hover/focus.

## Do not use when

Интерактивный контент — Popover. Важное подтверждение — Modal.

## Related

- [popover](popover.md)
- [modal](modal.md)

## Props

| Prop               | Type                                                                  | Default            | Description                                                                            |
| ------------------ | --------------------------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------- |
| `Tooltip`          | open?, defaultOpen?, onOpenChange?, children                          |                    | Root-компонент. Поддерживает controlled и uncontrolled режимы открытия.                |
| `Tooltip.Trigger`  | Radix PopoverTriggerProps                                             |                    | Триггер рендерится через asChild, поэтому внутрь передается ваш интерактивный элемент. |
| `Tooltip.Content`  | title, subTitle, icon, actionSlot, side, align                        |                    | Портальный слой подсказки с заголовком, опциональным описанием, иконкой и action slot. |
| `side / align`     | "top" \| "right" \| "bottom" \| "left" / "start" \| "center" \| "end" | `"top" / "center"` | Позиция подсказки относительно trigger.                                                |
| `showArrow`        | boolean                                                               | `true`             | Показывает стрелку, направленную на trigger.                                           |
| `maxWidth`         | number                                                                | `338`              | Максимальная ширина Tooltip.Content. Фактическая ширина ограничивается viewport.       |
| `collisionPadding` | number \| sides object                                                | `8`                | Отступ от краев экрана при автоматическом избежании столкновений.                      |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
