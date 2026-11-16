# Conventions

## Project UX rules

Before changing the HRM interface, read [the project's UX rules](../../../../ui-rules.md).
This file collects the user's decisions on navigation, chevrons, buttons, and future UX conventions.
Apply these rules alongside the component documentation; record new user decisions there.
For a user-provided design link, inspect every descendant through the leaf nodes and verify the rendered implementation against the source. Follow the complete design-link verification rule in that file.

Examples use `@games-alabuga/ui-kit`. Resolve the app's installed channel first (`@games-alabuga/ui-kit`, `@games-alabuga/ui-kit-dev`, or `@games-alabuga/ui-kit-dev-redesign`) and use it consistently.
Styles: import that package's `styles.css` once globally. No extra reset/normalize is needed.

## UIKitProvider

Required at the app root. Mounts `<Modals />` and `<Alerts />`.

| Prop                   | Default | Role                           |
| ---------------------- | ------- | ------------------------------ |
| `withScreenProvider`   | `true`  | `useScreenSize`                |
| `withThemeProvider`    | `true`  | `html` theme class, `useTheme` |
| `withLanguageProvider` | `true`  | `useLanguage`                  |

Nesting: Screen → Theme → Language → children + portals.

## Tokens

Import `Color`, `Size`, `Type` from the package.

| Enum    | Keys                                                                                                     | Notes                                             |
| ------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `Color` | Brand, Danger, Positive, Action, Warning, Info, Secondary, Inverse, ContrastDark, ContrastLight, Generic | `Secondary` and `Inverse` both map to `"inverse"` |
| `Type`  | Fill, Outline, Ghost, Flat                                                                               | Visual appearance, not HTML `type`                |
| `Size`  | Xs, Sm, Md                                                                                               |                                                   |

`HtmlType` (button / submit / reset) is used as `htmlType` on Button/IconButton. Prefer `htmlType="submit"` or the `HtmlType` const if imported from types — it is not re-exported from the package root.

### Text

```tsx
import {
  Text,
  TextVariant,
  TextWeight,
  TextColor,
  TextShade,
} from "@games-alabuga/ui-kit";

<Text
  as="p"
  variant={TextVariant.H4}
  color={TextColor.Basic}
  shade={TextShade.Complementary}
>
  Caption
</Text>;
```

- `TextVariant`: `B1–B3`, `C1–C2`, `D1–D3`, `H1–H5`
- `TextColor`: action, basic, brand, contrastDark, contrastLight, danger, info, inverse, inverseAdditional, positive, utility, warning
- `TextShade`: heavy, light, medium, complementary, hint, primary, secondary
- `TextWeight`: regular, medium, semibold, bold

## Icons

Use `lucide-react` components as **values**, not elements.

| Component                                        | Icon API                                           |
| ------------------------------------------------ | -------------------------------------------------- |
| `Button`                                         | `iconLeft`, `iconRight`, `iconOnly` (`LucideIcon`) |
| `IconButton`                                     | `icon` (required unless `asChild`)                 |
| `Tab`, `Chips`, `ListItem`, `Input`, `Accordion` | often `iconLeft` / `iconRight`                     |

```tsx
// correct
<Button iconLeft={Plus}>Add</Button>
<IconButton icon={Settings} />

// wrong
<Button><Plus /> Add</Button>
<IconButton iconLeft={Settings} />
```

## asChild

Used on `Button`, `IconButton`, `Chips`, `ListItem`, `Tab`. Merges kit styles onto a single child (Radix `Slot`).

When `asChild`:

- pass exactly one element (`<Link>`, `<a>`)
- icon / loading / count / htmlType props are forbidden by types
- for `IconButton`, put the icon in the child, not in `icon`

```tsx
<Button asChild color={Color.Brand} size={Size.Xs}>
  <Link to="/components">Компоненты</Link>
</Button>
```

## Overlays

Need `UIKitProvider`. Prefer `useUiController()` or the exported controllers.

```tsx
import {
  useUiController,
  modalController,
  alertController,
} from "@games-alabuga/ui-kit";

const { showModal, showAlert } = useUiController();

showModal({
  title: "Подтвердите действие",
  content: <ConfirmForm />,
});

showAlert("Сохранено", "success");
// or
alertController.show({ message: "Сохранено", type: "success" });
```

- `modalController.show` / `close` / `closeById`
- `alertController.show` / `close`
- Local `Modal` still uses `open` + `onOpenChange`

## Utilities (not catalog pages)

Import from the package root; do not treat as components:

- Tokens: `Color`, `Size`, `Type`
- Classnames: `cn`, `mergeStyleWithVerticalPadding`
- Table re-exports: `getCoreRowModel`, `createColumnHelper`, `tableStyles`, …
- Text token maps: `TEXT_VARIANTS`, `TEXT_COLOR_CATEGORIES`, …

## Choosing components

| Need                               | Use                                         | Not                                             |
| ---------------------------------- | ------------------------------------------- | ----------------------------------------------- |
| Text + optional icons              | `Button`                                    | `IconButton`                                    |
| Square icon control                | `IconButton`                                | `Button` with only an icon child                |
| Button that opens a menu           | `ButtonDrop` or `ActionPopover`             | `Select`                                        |
| Form text                          | `Input`                                     | `TextArea` (long text), `InputNumber` (numeric) |
| Chat composer with files           | `InputMessage`                              | `TextArea`                                      |
| One date in a form field           | `DatePicker`                                | `Calendar` (grid only), `DateRange`             |
| Date range                         | `DateRange`                                 | `DatePicker`, `Calendar`                        |
| Field chrome around a custom input | `FieldLabel` / `FieldHint` / `FieldWrapper` | `Label` (badge), raw `<label>`                  |
| Popup on an element                | `Popover` / `Tooltip`                       | `Modal`                                         |
| Blocking dialog                    | `Modal` / `modalController`                 | `Popover`                                       |
| Data grid                          | `Table` + `useDataTableFilters`             | `FilterList` (facet list UI)                    |
| Column visibility                  | `TableColumnsModal`                         | Hand-rolled checkbox list                       |
