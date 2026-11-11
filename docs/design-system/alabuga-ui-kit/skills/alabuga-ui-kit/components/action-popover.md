# ActionPopover

Export: `ActionPopover`

Docs: `/components/action-popover`

Group: Feedback

Props source: docs

## When to use

Меню действий (редактировать / удалить / ещё) у кнопки или строки.

## Do not use when

Произвольный контент — Popover. Выбор значения — Select / ButtonDrop.

## Related

- [popover](popover.md)
- [button](button.md)
- [button-drop](button-drop.md)

## Props

| Prop             | Type       | Default     | Description                                                                                                                         |
| ---------------- | ---------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `selectedLabel`  | ReactNode  | `undefined` | Текст или контент слева: обычно счётчик выбранных элементов. Если не передан или пустая строка — не рендерится и не занимает отступ |
| `children`       | ReactNode  | `undefined` | Слот действий справа от selectedLabel (кнопки, меню и т.п.)                                                                         |
| `onClose`        | () => void | `undefined` | Обработчик клика по кнопке закрытия. Если не передан — кнопка закрытия не отображается                                              |
| `closeAriaLabel` | string     | `undefined` | ARIA-лейбл кнопки закрытия. Используется только при наличии onClose                                                                 |
| `className`      | string     | `undefined` | Дополнительные классы корневого контейнера                                                                                          |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
