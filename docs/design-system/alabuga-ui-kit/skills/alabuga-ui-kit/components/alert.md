# Alert

Export: `Alert`

Docs: `/components/alert`

Group: UI Kit

Props source: docs

Also exported: `alertController`

## When to use

Статусное сообщение на странице или тост через alertController / showAlert.

## Do not use when

Блокирующий диалог — Modal. Постоянный маркетинговый блок — Banner.

## Related

- [banner](banner.md)
- [modal](modal.md)
- [use-ui-controller](use-ui-controller.md)

## Props

| Prop                           | Type                                          | Default      | Description                                                                                                                         |
| ------------------------------ | --------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `type`                         | "positive" \| "danger" \| "warning" \| "info" | `"positive"` | Определяет цветовую схему и иконку alert.                                                                                           |
| `title`                        | ReactNode                                     |              | Основной текст уведомления.                                                                                                         |
| `description`                  | ReactNode                                     |              | Дополнительное описание. Если оно отсутствует, Alert переходит в компактный layout.                                                 |
| `actions`                      | ReactNode                                     |              | Кнопки или ссылки для действия внутри alert.                                                                                        |
| `closable`                     | boolean                                       | `true`       | Показывает кнопку закрытия.                                                                                                         |
| `onClose`                      | () => void                                    |              | Callback локального Alert. В programmatic API вызывается при closeAlert или автозакрытии.                                           |
| `Alerts / UIKitProvider`       | container                                     |              | Programmatic alerts хранятся в zustand store и выводятся контейнером Alerts. UIKitProvider подключает этот контейнер автоматически. |
| `useUiController().showAlert`  | (message \| options, type?) => alertId        |              | Открывает alert из обработчика. options поддерживает message, type, duration, description, actions, closable и onClose.             |
| `useUiController().closeAlert` | (id?: string) => void                         |              | Закрывает alert по id. Если id не передан, закрывается последний alert в стеке.                                                     |

## Example

```tsx
import { useUiController } from "@games-alabuga/ui-kit";

const { showAlert } = useUiController();
showAlert("Изменения сохранены", "success");
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
