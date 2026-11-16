---
name: alabuga-ui-kit
description: >-
  Uses the Alabuga UI kit (@games-alabuga/ui-kit) instead of shadcn, MUI, or custom
  HTML. Covers Button, ButtonDrop, IconButton, Input, DatePicker, InputMessage,
  Select, Table, Modal, Text, compound Card and StartBlock, layout, tokens, Color/Size/Type. Use when building
  UI, forms, tables, modals, reviewing kit usage, auditing components, or when
  the user asks whether they use the design system correctly or to check against
  kit docs. Guides shared application layouts, route-based content width, and
  header/sidebar navigation when creating pages or changing the app shell.
  Builds projects from a short pattern request by asking for missing page content and navigation.
---

# Alabuga UI kit

## HRM project UX rules

Before editing this project's UI, read [the user's UX rules](../../../../ui-rules.md).
Keep new user decisions in that shared file and follow them alongside this skill and component documentation.
When the user supplies a design link, follow its complete verification rule: inspect the entire target hierarchy down to every leaf and validate the rendered result, not only the root or overall appearance.

## Setup

First resolve the installed package from the app's `package.json`: `@games-alabuga/ui-kit`, `@games-alabuga/ui-kit-dev`, or `@games-alabuga/ui-kit-dev-redesign`. All examples and catalog snippets use the canonical name; substitute the installed channel consistently for component and CSS imports. Do not install another channel just to match an example. If multiple channels are present and usage does not establish the intended one, clarify before changing imports.

```tsx
import { UIKitProvider } from "@games-alabuga/ui-kit";
import "@games-alabuga/ui-kit/styles.css";

createRoot(document.getElementById("root")!).render(
  <UIKitProvider>
    <App />
  </UIKitProvider>
);
```

Import components **only** from the installed kit package root. Never from relative kit paths, shadcn, MUI, or Ant Design.

Import kit CSS once at the global app entry and mount one `UIKitProvider` above the shared interface. Do not add reset/normalize or global control resets for the kit. Remove conflicting starter demo styles in new apps; inspect existing product styles before changing them. Use the same installed package channel for components and CSS.

Enable the shared header's `showThemeSwitcher` and keep the kit theme provider enabled in `UIKitProvider`. Use the built-in theme state and persistence; do not add a second theme provider. Do not add account or notification controls unless requested.

## Build from a short request

A request such as «Собери проект по паттерну alabuga-ui-kit» is sufficient; the user need not name reference files or kit APIs. Read the shared layout pattern, inspect the existing project, then ask only for missing product decisions: what the app does, its pages and their content/actions/data, and the navigation hierarchy. Group related questions. Use `TabsOverflow` inside `Header` by default and ask which sections it switches. Explicitly ask whether Sidebar is needed and which items it contains; top tabs do not answer that question. If the user already requested Sidebar, include it and ask only for its missing items and relationship to Header navigation. Never infer «without Sidebar» from silence or from the demo configuration. Preserve an explicit refusal or existing navigation. Agree ordinary-page width without copying the demo's numeric width into the user's prompt; tables use fill. If content is already specified, do not ask again. Wait for answers that determine the product before building that part, then select the linked table/card patterns yourself. Local component fixes do not start this interview.

## Workflow

For a new app, new page, or shell/navigation change, first read [the shared app layout pattern](references/shared-app-layout.md). Inspect and reuse the existing shell and router before creating anything. Reuse known product decisions; ask only for missing page requirements, navigation and ordinary-page width. The shared shell owns one `AppLayout`; pages provide content, route metadata chooses width, and primary table pages use `container="fill"`. Small component edits do not require a new layout interview.

For a table page, use only the shared header, agreed sidebar, and `Table` with its built-in toolbar. Do not invent page headings, descriptions, cards, metrics, or extra actions. Return the table directly or in a Fragment with its modals; do not add Section, section, div, Card or custom page wrappers around it. The table surface fills available space even with few or no rows, without stretching rows or inserting blank ones. Enable built-in selection checkboxes with `enableRowSelection` and end-of-row actions with `rowActions`; the example opens record details in a kit Modal. Keep status tabs with counters, controller-bound search, filtered row count, reset button and column settings inside `toolbarProps`. Use kit components for these slots. Do not copy story-only import/export stubs or diagnostic content.

1. Read [catalog.md](catalog.md) and pick a component. The catalog is the public API of this kit version.
2. Read [components/<id>.md](components/button.md) for props (`Props source: docs` or `types`).
3. Follow [conventions.md](conventions.md) for tokens, icons, `asChild`, overlays.
4. If it is not in the catalog, tell the user — do not invent a lookalike.

When building or customizing cards or a section's search/action header, read [the Card and StartBlock composition pattern](references/compound-card-start-block.md). Prefer their compound APIs for new compositions; preserve valid shorthand props in existing code. The pattern covers section ordering, Card typography, optional sections, and StartBlock sticky elevation inside the existing scroll container. It does not call for adding a StartBlock above a Table that already owns its toolbar.

For a complete page with a StartBlock and a card list, read [the card page pattern](references/start-block-card-page.md). When asked to build a project with both a table page and a card page at once, combine it with the shared app layout pattern and its linked two-page example. Use one shell and router, route-owned widths, and the agreed navigation. The example uses Header TabsOverflow navigation, a fill table, and a 960 px card page; these are example choices, not mandatory product settings. Search, category tabs, nested-card filtering, creation and details work on local demo data that resets on leaving the page.

Follow the pattern's linked source files as a structure example, not one large file to paste into `App.tsx`. Reuse the project's architecture. Separate the app shell, route/navigation configuration, page rendering, and substantial table state; keep demo data separate and pass rows into the page. Derive filtered rows/count/columns instead of duplicating state. Keep route paths in one place, use named handlers for multi-step changes, and choose page-state reset/persistence deliberately without remounting the shared shell. Do not add stores, factories, wrappers, or memoization without a concrete need.

For a new app with undecided navigation, default to `TabsOverflow` as `Header.children`; ask for its sections and any distinct Sidebar subsections. Reuse existing decisions and do not reintroduce declined top navigation. The table's `middleSlot` accepts arbitrary React children (text, counters, buttons, or other components). The example label marks an extension point and must be replaced or removed for the product. Selection/actions columns stay 56 px while data columns fill available width; do not patch them with consumer CSS.

## Review

When the user asks to check kit usage, review the project, audit components, or compare with the documentation:

1. Read this skill, [catalog.md](catalog.md), and [conventions.md](conventions.md).
2. For prop truth of **this installed version**, also read `.d.ts` in `node_modules` for the resolved package. Types win if they disagree with the catalog.
3. Scan the app (not `node_modules`) for kit imports and for shadcn / MUI / Ant Design / raw HTML that should be kit.
4. Fix wrong APIs. Replace lookalikes with catalog components. Add `UIKitProvider` and the installed package's `styles.css` if missing.
5. Do not invent APIs that are not in the catalog or `.d.ts`.
6. Apply edits, then summarize fixes vs skipped items.

For layout, navigation, or global-style review, also read [the shared app layout pattern](references/shared-app-layout.md). Check that pages reuse one shell, width comes from route metadata without page effects, top navigation uses route-controlled `TabsOverflow`, mobile routes remain reachable, and CSS is global without additional resets. Preserve valid separate shells outside the shared interface and existing product styling.

For table pages, check full height with 0, 1, 3, and many rows, internal scrolling, the absence of unrequested content and page wrappers, built-in checkboxes, and working last-column actions. Verify search/status tabs, source counts on tabs, filtered toolbar count, reset without losing column settings, and the header theme switch with persistence after reload. Report browser or agent-behavior checks that were not actually performed.

## Hard rules

- Variants: `Color.Brand`, `Size.Xs`, `Type.Fill`, `TextVariant.H4` — not `"primary"` / `"contained"` / `"md"` unless the docs page lists string unions.
- `Button.type` is visual (`Type.Fill` | `Outline` | `Ghost` | `Flat`). DOM type is `htmlType`.
- Lucide icons go in **props**, not as JSX children: `iconLeft={Plus}`, `iconOnly={Plus}`. `IconButton` uses **`icon={Settings}`**, not `iconLeft`.
- `asChild`: exactly one element child. No `iconLeft` / `icon` / `loading` / `count`.
- Overlays (`modalController`, `alertController`, `useUiController`) need `UIKitProvider`.

## Canonical examples

```tsx
import {
  Button,
  IconButton,
  Color,
  Size,
  Type,
  IconButtonType,
} from "@games-alabuga/ui-kit";
import { Plus, Settings } from "lucide-react";

<Button type={Type.Fill} color={Color.Brand} size={Size.Xs} iconLeft={Plus}>
  Сохранить
</Button>

<IconButton icon={Settings} type={IconButtonType.flat} />
```

## Do not

- Do not copy `usage.ts` snippets that import from `"kit"` — that is the local package name. Consumers use their installed `@games-alabuga/ui-kit` channel.
- Do not pass `"button"` to `Button.type`.
- Do not put `<Plus />` inside `Button` children for an icon.
