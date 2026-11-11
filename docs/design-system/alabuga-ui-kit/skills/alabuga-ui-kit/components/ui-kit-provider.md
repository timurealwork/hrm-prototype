# UIKitProvider

Export: `UIKitProvider`

Group: Setup

Props source: types

Also exported: `ThemeProvider`, `ScreenProvider`, `LanguageProvider`

## When to use

Корень приложения: тема, экран, язык, порталы Modal и Alert.

## Do not use when

Повторно оборачивать отдельные страницы, если провайдер уже на root.

## Related

- [use-ui-controller](use-ui-controller.md)
- [hooks](hooks.md)
- [modal](modal.md)
- [alert](alert.md)

## Props

| Prop                   | Type      | Default | Description |
| ---------------------- | --------- | ------- | ----------- |
| `children`             | ReactNode |         |             |
| `withScreenProvider`   | boolean   |         |             |
| `withThemeProvider`    | boolean   |         |             |
| `withLanguageProvider` | boolean   |         |             |

## Example

```tsx
import { UIKitProvider } from "@games-alabuga/ui-kit";
import "@games-alabuga/ui-kit/styles.css";

<UIKitProvider>
  <App />
</UIKitProvider>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
