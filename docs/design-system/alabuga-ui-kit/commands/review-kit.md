---
name: review-kit
description: Review the project against the installed Alabuga UI kit catalog and types, then fix incorrect usage.
---

# Review Alabuga UI kit usage

The user wants you to check whether this project uses its installed Alabuga UI kit channel correctly for **this installed version**.

1. Open the `alabuga-ui-kit` skill, then `catalog.md` and `conventions.md`. The catalog is the public API.
2. Resolve the installed channel from package.json (`@games-alabuga/ui-kit`, `@games-alabuga/ui-kit-dev`, or `@games-alabuga/ui-kit-dev-redesign`) and read its `.d.ts` in `node_modules`. Catalog chooses components; types win on props if they disagree. Use the installed channel for every import; do not add another package to match a canonical example.
3. Scan the app (not `node_modules`) for UI: imports, buttons, inputs, tables, modals, raw HTML controls, shadcn/MUI/Ant Design.
4. Fix incorrect kit APIs (`variant="primary"`, icons as children, wrong component).
5. Replace lookalikes with kit components when a catalog entry exists.
6. Add `UIKitProvider` and the installed package's `styles.css` if missing at the app root.
7. Do not invent components or props that are not in the catalog or `.d.ts`.
8. Read the skill's `references/shared-app-layout.md` when reviewing layout/navigation. Check that the shared interface reuses one `AppLayout`, pages contain content only, and route metadata controls width without page effects. Primary table pages use `container="fill"`; other pages use the agreed width. Preserve intentional separate shells such as a login screen.
9. Check route-controlled `TabsOverflow` in `Header`, sidebar selection, direct links and browser history. Since header children disappear on mobile, check equivalent navigation through `Header.menuItems`. Ask only about missing product decisions; do not restart an already answered layout interview.
10. Check one global kit CSS import and a shared provider. Do not add reset/normalize or global control resets. Remove conflicting demo styles in a new scaffold; inspect the purpose of existing product styles before editing them. Report runtime checks that could not be performed.
11. For a table page, keep only the shared header, agreed sidebar, and table with its built-in toolbar unless extra content was requested. Check height with 0, 1, 3, and many rows: table area fills the available space, row heights stay normal, scrolling is internal. Remove accidental height-breaking wrappers rather than adding fixed heights, embedded mode or blank rows.
12. Check that status tabs and controller-bound search filter the data, the toolbar count reflects those results, and column settings apply/cancel correctly. Tab counters reflect the source dataset, including zero counts. Reset clears search and selects All without losing column settings. Keep all controls inside `toolbarProps` using kit components, with no Section/section/div/Card wrapper around the table. Check built-in selection checkboxes and the last-column `rowActions` menu: Open must show the correct record in a kit Modal. Do not include story-only import/export stubs, diagnostic content or unused actions.
13. Check `Header.showThemeSwitcher`, the enabled theme provider in `UIKitProvider`, and persistence across navigation/reload. Do not add a second provider or custom theme state. Account and notifications require a product request. Explicitly distinguish executed browser checks from checks left for the consumer app.
14. Review code boundaries: the shell owns layout, routes own navigation metadata, the page renders content, and substantial table state lives beside that page. Keep demo data separate and route paths centralized. Avoid duplicated derived state, multi-step logic buried in JSX, unrelated pages in one file, and abstractions without a use case. Verify intentional reset/persistence between current and archived data without remounting the shared shell.
15. Verify that undecided header navigation was offered as `TabsOverflow` independently of the sidebar, without repeating an answered question. Check selection/actions columns stay 56 px at different viewport widths and after hiding data columns. `middleSlot` accepts arbitrary ReactNode content; replace/remove technical example labels in product UI rather than creating an outer section.

Apply the edits. Summarize what you changed and what you left because it is not in kit.
