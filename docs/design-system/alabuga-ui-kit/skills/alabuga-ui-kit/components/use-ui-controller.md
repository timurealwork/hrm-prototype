# useUiController

Export: `useUiController`

Group: Setup

Props source: types

Also exported: `uiController`, `useOverlayController`, `overlayController`

## When to use

Показать Modal или Alert из обработчика без локального open-стейта.

## Do not use when

Локальный диалог с open/onOpenChange — Modal. Тост на странице как блок — Alert.

## Related

- [modal](modal.md)
- [alert](alert.md)
- [ui-kit-provider](ui-kit-provider.md)

## Props

| Prop             | Type                                                                                                                                                                                                                                                                                             | Default | Description |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | ----------- |
| `modal`          | { show<TResult = unknown>( contentOrOptions: ReactNode \| ProgrammaticModalOptions<TResult>, options?: Omit<ProgrammaticModalOptions<TResult>, "content"> ): string; close<TResult = unknown>(result?: TResult): void; closeById<TResult = unknown>(modalUid: string, result?: TResult): void; } |         |             |
| `alert`          | { show( messageOrOptions: ReactNode \| ProgrammaticAlertOptions, type?: ProgrammaticAlertType ): string; close(id?: string): void; }                                                                                                                                                             |         |             |
| `showModal`      | showModal<TResult = unknown>( contentOrOptions: ReactNode \| ProgrammaticModalOptions<TResult>, options?: Omit<ProgrammaticModalOptions<TResult>, "content"> ): string;                                                                                                                          |         |             |
| `closeModal`     | closeModal<TResult = unknown>(result?: TResult): void;                                                                                                                                                                                                                                           |         |             |
| `closeModalById` | closeModalById<TResult = unknown>(modalUid: string, result?: TResult): void;                                                                                                                                                                                                                     |         |             |
| `showAlert`      | showAlert( messageOrOptions: ReactNode \| ProgrammaticAlertOptions, type?: ProgrammaticAlertType ): string;                                                                                                                                                                                      |         |             |
| `closeAlert`     | closeAlert(id?: string): void;                                                                                                                                                                                                                                                                   |         |             |

## Example

```tsx
import { Button, useUiController } from "@games-alabuga/ui-kit";

const { showModal, showAlert } = useUiController();
showAlert("Сохранено", "success");
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
