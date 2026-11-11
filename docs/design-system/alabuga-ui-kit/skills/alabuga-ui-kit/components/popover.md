# Popover

Export: `Popover`

Docs: `/components/popover`

Group: Feedback

Props source: docs

## When to use

Всплывающая панель у якоря (фильтры, короткие формы, списки).

## Do not use when

Блокирующий диалог — Modal. Меню действий с пунктами — ActionPopover. Только текст-подсказка — Tooltip.

## Related

- [action-popover](action-popover.md)
- [modal](modal.md)
- [tooltip](tooltip.md)

## Props

| Prop                  | Type                                                                                         | Default | Description                                                                                                                                                                                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Popover`             | open?, onOpenChange?, children                                                               |         | Root-компонент. Может быть uncontrolled или controlled через open/onOpenChange.                                                                                                                                                                                    |
| `Popover.Trigger`     | Radix PopoverTriggerProps                                                                    |         | Триггер рендерится через asChild, поэтому внутрь передается ваш Button, input или другой интерактивный элемент.                                                                                                                                                    |
| `Popover.Content`     | side, align, sideOffset, collisionPadding, matchTriggerWidth, maxHeight, closeOnOverlayClick |         | Портальный слой с позиционированием Radix. На мобильном Content открывается через Modal, сохраняя тот же open state.                                                                                                                                               |
| `Popover.Surface`     | className?, children, search?                                                                |         | Визуальная оболочка для контента popover: фон, border, radius и shadow. Через search можно включить поисковый инпут как в фильтре таблицы.                                                                                                                         |
| `search`              | boolean \| PopoverSearchConfig                                                               |         | Включает SearchAutocomplete в шапке Surface. `true` — дефолтный инпут, объект — placeholder, value, onValueChange, onClear, emptyMessage, slot и остальные пропсы SearchAutocomplete. Если поиск ничего не нашёл (нет children), показывается «Ничего не найдено». |
| `Popover.ScrollArea`  | maxHeight, onScrollEnd, isLoading, hasMore                                                   |         | Скроллируемый контейнер внутри Content. Подходит для длинных списков и lazy loading.                                                                                                                                                                               |
| `matchTriggerWidth`   | boolean                                                                                      |         | Делает ширину Content равной ширине trigger.                                                                                                                                                                                                                       |
| `sideMenu`            | boolean                                                                                      |         | Используется мобильным fallback: Content будет открыт как боковая Modal-панель.                                                                                                                                                                                    |
| `closeOnOverlayClick` | boolean                                                                                      | `true`  | Определяет, закрывать ли мобильное Modal-представление при клике по overlay.                                                                                                                                                                                       |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
