# Hooks

Export: `useTheme`

Group: Setup

Props source: none

Also exported: `useScreenSize`, `useLanguage`, `useDraftState`, `useDebouncedValue`

## When to use

Тема (useTheme), брейкпоинт (useScreenSize), язык (useLanguage), черновик фильтра (useDraftState), debounce (useDebouncedValue).

## Do not use when

Оверлеи — useUiController. Состояние таблицы — useTable / useDataTableFilters.

## Related

- [ui-kit-provider](ui-kit-provider.md)
- [use-ui-controller](use-ui-controller.md)
- [theme-switcher](theme-switcher.md)

## Props

_Пропсы не извлеклись. Не выдумывай API — читай `.d.ts` пакета._

## Example

```tsx
import {
  useTheme,
  useScreenSize,
  useLanguage,
  useDraftState,
  useDebouncedValue,
} from "@games-alabuga/ui-kit";

const { theme, setTheme } = useTheme();
const { isMobile } = useScreenSize();
const { language } = useLanguage();
const { draft, setDraft, apply } = useDraftState({ defaultValue: "" });
const { debouncedValue, setValue } = useDebouncedValue("", { delay: 300 });
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
