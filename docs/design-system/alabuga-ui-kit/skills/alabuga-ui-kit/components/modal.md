# Modal

Export: `Modal`

Docs: `/components/modal`

Group: Feedback

Props source: docs

Also exported: `Modals`, `ModalType`, `useModalStore`, `useModalsEntries`, `useProgrammaticModals`, `modalController`, `useModalContext`, `ModalContext`

## When to use

Диалог, который блокирует страницу: подтверждение, короткая форма, iceBox/dialog. Из обработчика — modalController / useUiController().showModal.

## Do not use when

Подсказка у элемента — Tooltip. Неблокирующая панель у триггера — Popover. Меню действий — ActionPopover.

## Related

- [popover](popover.md)
- [action-popover](action-popover.md)
- [tooltip](tooltip.md)
- [use-ui-controller](use-ui-controller.md)

## Props

| Prop                                  | Type                             | Default   | Description                                                                                                                      |
| ------------------------------------- | -------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `open`                                | boolean                          |           | Управляет видимостью локального Modal. Для закрытия компонент вызывает onOpenChange(false).                                      |
| `onOpenChange`                        | (open: boolean) => void          |           | Синхронизирует состояние открытия с внешним state или закрывает программную модалку в контейнере.                                |
| `type`                                | "modal" \| "dialog" \| "iceBox"  | `"modal"` | Меняет визуальный сценарий: обычная модалка, компактный dialog или боковой iceBox.                                               |
| `size`                                | "xs" \| "sm" \| "md"             | `"md"`    | Задает ширину контента для обычного Modal.                                                                                       |
| `title / subtitle`                    | ReactNode                        |           | Контент шапки модального окна.                                                                                                   |
| `actionSlot`                          | ReactNode                        |           | Дополнительные действия в шапке. В iceBox переносится в отдельный блок под шапкой.                                               |
| `headBottomSlot`                      | ReactNode                        |           | Слот под title и subtitle. Дочерние элементы растягиваются на всю ширину: одна кнопка занимает 100%, две делят ряд поровну.      |
| `slotHead`                            | ReactNode                        |           | Полноширинный слот под шапкой и над контентом. На десктопе отступы 20px по горизонтали и 16px снизу, на мобильном — 16px и 14px. |
| `bottomSlot`                          | ReactNode                        |           | Футер с основными кнопками действий.                                                                                             |
| `closeOnOverlayClick / closeOnEscape` | boolean                          | `true`    | Разрешает закрытие кликом по overlay и клавишей Escape. В programmatic API блокируется через preventClose.                       |
| `Modals / UIKitProvider`              | container                        |           | Programmatic modal рендерится стеком Modals. В приложении обычно достаточно обернуть корень в UIKitProvider.                     |
| `useUiController().showModal`         | (content \| options) => modalUid |           | Открывает модалку из любого обработчика. options поддерживает title, subtitle, content, size, preventClose и onClose(result).    |
| `useUiController().closeModal`        | (result?: T) => void             |           | Закрывает верхнюю программную модалку и передает result в onClose. Для конкретного id используйте closeModalById.                |

## Example

```tsx
import { Button, useUiController } from "@games-alabuga/ui-kit";

function Example() {
  const { showModal } = useUiController();
  return (
    <Button
      onClick={() =>
        showModal({
          title: "Удалить запись?",
          content: "Действие нельзя отменить.",
        })
      }
    >
      Удалить
    </Button>
  );
}
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
