# Automation UX/UI audit

Date: 2026-11-15  
Package: `@games-alabuga/ui-kit-dev-redesign` (docs snapshot 0.0.324)  
Browser check: **unavailable** — Cursor session tools have no functional browser interaction (no Playwright/Puppeteer/Chrome DevTools MCP; only Cursor shell/web/image + Figma `mcp_auth`). Existing `artifacts/ux-review/*.png` kept as baseline evidence and were **not** overwritten. No unsupported visual PASS claims.

## 1. Normalization rules (Alabuga DS)

| Element | Rule |
| --- | --- |
| Primary actions | `Button` `Type.Fill`, usually `Size.Sm`, `Color.Brand` (or `Danger` for destructive confirm) |
| Secondary / cancel | `Button` `Type.Flat` (HRM rule: never `Type.Outline`), `Size.Sm`, immediately before primary |
| Icon-only toolbar / contextual | `IconButton` `Size.Sm` `Type.Flat` (not `Button` `iconOnly`) |
| Panel / overlay close | kit `CloseBtn` when closing a panel/overlay |
| Text add actions | `Button` `Size.Sm` `Type.Flat` with visible label (+ optional `iconLeft`) |
| Duration / numeric | kit `InputNumber` via `EditorNumber` (not `Input type="number"`) |
| Surfaces with header actions | compound `Card` (`Header` / `HeaderText` / `Title` / `Actions` / `Content`) |
| Typography | kit `Text` + variants; no raw heading CSS |
| Dialogs | kit `Modal` with `bottomSlot` for actions; `title`/`subtitle` for context |
| Modal footer layout | DS `bottomSlot` is only a padded shell (`footerClasses`: border/padding/bg). **No** DS flex/justify for action rows. Scoped product layout `.bp-modal-footer` (token gap, `justify-content: flex-end`) mirrors TableColumnsModal’s `justify-end gap-3` pattern. Priority of prior left-aligned footers: **P2** (consistency), not P1 |
| Forms in modals | Real `<form>` + `htmlType="submit"` / `form={id}`; Enter submits; `noValidate` when inline `hintError` must win over native required balloons; trim + inline `Input` `error`/`hintError`; keep `expected` concurrency guard |
| Tokens | Prefer `--generic-spacing-*`, `--line-*`, `--background-*`, `--text-*`; no arbitrary hex/radius; **do not** override kit control size/padding/background/hover |

## 2. Implementation groups

| Group | Scope | Status |
| --- | --- | --- |
| **1** | Simulation close consistency, live-run exit, modal footers (create/rename/delete/unsaved switch), create/rename Enter+validate | **Accepted** (Codex review + follow-up corrections in this pass) |
| **2** | Right sidebar / node properties density & action placement; port/rule IconButton; CloseBtn panels; node CSS kit overrides; create/rename Size.Sm + noValidate | **Implemented (this pass)** |
| 3 | Block library search/categories/empty | Remaining |
| 4 | Node cards, ports, contextual menus | Remaining (diagram handle geometry preserved; kit button overrides removed in group 2) |
| 5 | Canvas tools, selection chrome, floating controls | Remaining |
| 6 | Remaining modals/menus outside groups 1–2 | Remaining |
| 7 | Simulation panel internals, validation strip, empty/loading states | Remaining |
| 8 | Final cross-feature consistency pass | Remaining |

## 3. Scenario matrix (12 required)

| # | Scenario | Priority findings | Group | State |
| --- | --- | --- | --- | --- |
| 1 | Create / configure nodes | Library + properties inconsistencies (sizes, action placement) | 2–4 | **Partially improved (code)** — properties/ports/rules normalized in group 2; library (group 3) and node chrome (group 4) still open. Not browser-verified |
| 2 | Copy / delete nodes | Delete confirm footer was left-aligned via `bp-row`; weak object title | **1** | **Footer + subtitle fixed in code** (group 1). Full copy/delete scenario not browser-verified; do not treat whole scenario as closed |
| 3 | Create / delete ports | Port delete far from heading; add was icon-only; confirm used `bp-row` | **2** | **Fixed in code** — header delete, text add, `.bp-modal-footer`. Not browser-verified |
| 4 | Connect nodes | Canvas/edge UX density | 5 | Open (audit) |
| 5 | Rule groups | Section headers / nested cards; icon-only Button sizes | **2** | **Fixed in code** — `RuleSection` → `IconButton` Sm Flat; group header Sm. Not browser-verified |
| 6 | Add / delete conditions | Action placement vs object | **2** | **Fixed in code** via shared `RuleSection` IconButtons + existing text add. Not browser-verified |
| 7 | Add / delete actions | Same | **2** | **Fixed in code** via shared `RuleSection` + text «Действие». Not browser-verified |
| 8 | Change parameters | Field density / kit field wrappers; duration used `Input type="number"` | **2** | **Duration → `EditorNumber`**; other fields already Size.Sm wrappers. Not browser-verified |
| 9 | Save / publish | Dirty/lock interactions OK; no domain change | — | Preserved |
| 10 | Simulation / run history | Toolbar flask toggled panel while run stayed locked/playing; live inspect had no obvious exit | **1** | **Fixed in code** (group 1). Not browser-verified |
| 11 | Undo / redo | Present; locked during live/sim run | — | Preserved |
| 12 | Modals / menus / notices | Create/rename form + footers; port/lead confirms | **1+2** | **Group1 create/rename/delete/unsaved footers + form**; **group2 port + lead confirms → `.bp-modal-footer`**, create/rename `Size.Sm` + `noValidate`. Other dialogs (JSON, processes list polish) remain for later groups |

## 4. Group 1 — problems found / fixed / remaining

### Counts

| | |
| --- | --- |
| Found | 4 (sim close, live-run exit, modal footers, create/rename UX) |
| Fixed | 4 in code |
| Remaining in group 1 scope | 0 |
| Follow-ups applied in group 2 pass | create/rename `Input` `Size.Sm`; form `noValidate`; docs: footer alignment classified **P2**; record exact check outcomes |

### Found (code + baseline screenshots; not browser-verified after change)

1. **P1 — Simulation close inconsistency**  
   Toolbar flask toggled `showSimulation` only. Panel `Закрыть` called stop for `running`/`waiting` and cleared `playing`. Hiding via toolbar left a locked editor + playing timer.

2. **P1 — Live-run inspect dead-end**  
   Opening a history run locked the editor (`locked = !!liveRun`). Exit required reopening History → «Редактирование схемы». No contextual Flat exit on the inspection strip. Test panel could remain conceptually active alongside live inspect.

3. **P2 — Modal footer composition** (was listed as P1 in early notes; reclassified **P2** — consistency / alignment, not blocking)  
   Delete / unsaved-process / create-rename used `bp-row` or `lab-actions`. `lab-actions` pushes the first child with `margin-inline-end: auto`. `bp-row` keeps both start-aligned. DS Modal `bottomSlot` does not provide action-row layout.

4. **P1 — Create/rename UX**  
   Save only via button click; blank name thrown as Alert after submit attempt; no `hintError`; not a real form (Enter unreliable); nested list+form Modals rely on kit focus (kept).

### Fixed

| Fix | Files |
| --- | --- |
| Shared `closeSimulation()` used by toolbar toggle off and panel `onClose` (stop active run, clear playing, hide panel) | `workspace.tsx` |
| `openSimulation()` clears live run; `openLiveRun()` closes simulation first; panel hidden when `liveRun` | `workspace.tsx` |
| Contextual Flat «Вернуться к редактированию» on live-run strip | `workspace.tsx` |
| Delete + unsaved-switch dialogs: `.bp-modal-footer`, `Size.Sm`, Flat cancel → Fill(+Danger) primary, selected-object `subtitle` | `workspace.tsx`, `styles.css` |
| Create/rename: `<form>` + Enter, trim + `Input` error/hintError, `expected` concurrency preserved, footer normalized, helpful titles/subtitle | `automations-screen.tsx`, `styles.css` |
| Follow-up: create/rename `Input` `size={Size.Sm}`; form `noValidate` so native required UI does not bypass inline `hintError` (semantic `required` retained) | `automations-screen.tsx` |

### Remaining (out of group 1 / needs later groups or browser)

- Simulation panel internal control density (group 7).
- Visual confirmation at 1280×800 / 1440×900 / 1920×1080 / 1024 width — **not performed** (no browser tool).
- Git control commit deferred (Cursor instruction: no commits/push this assignment).

### Group 1 technical checks (actual Cursor shell outcomes; Codex independently re-ran)

| Check | Outcome |
| --- | --- |
| `npx tsc --noEmit` | Pass (exit 0) — Cursor shell + Codex re-check |
| Diff check vs assignment scope | Pass — Codex |
| `npm test` | Pass — **149/149** (Cursor shell output inspected by Codex) |
| `npm run build` | Pass — Next.js compiled successfully (Cursor shell output inspected by Codex) |

## 5. Group 2 — problems found / fixed / remaining

### Counts

| | |
| --- | --- |
| Found | 8 |
| Fixed | 8 in code |
| Remaining in group 2 scope | 0 functional items; visual confirmation deferred |
| New focused logic tests | 0 (no domain/logic change; UI-only control placement/composition) |

### Found

1. **P2 — PortEditor delete placement** — remove sat after fields, far from port heading.
2. **P2 — PortEditor add** — icon-only Plus without visible «Добавить вход/выход» text in sidebar.
3. **P2 — RuleSection icon actions** — `Button` `iconOnly` for drag/delete/reorder; density inconsistent with kit `IconButton`.
4. **P2 — Panel close** — library/properties used `Button` `iconOnly={X}` instead of `CloseBtn`.
5. **P1 — Node CSS impersonating kit controls** — `.automation-node-actions > button` and `.automation-node-add-port > button` forced width/height/padding/background/hover; `iconSize={16}` fought DS Sm sizing.
6. **P3 — Duplicate CSS override blocks** — repeated `.bp-editor-panel` / `.bp-condition-rule` rules.
7. **P2 — Wait duration** — `EditorInput type="number"` instead of `InputNumber`.
8. **P2 — Port/lead confirm footers** — still `bp-row` (alignment consistency with group 1 pattern).

### Fixed

| Fix | Files |
| --- | --- |
| Port cards: compound `Card` Xs Secondary; delete `IconButton` in `Card.Actions` next to title; distinct `aria-label`s; text Flat add | `properties.tsx` |
| Switch cases: same header-delete Card pattern | `properties.tsx` |
| Wait duration → `EditorNumber` (`InputNumber`) | `properties.tsx` |
| Port-delete confirm → `.bp-modal-footer`, Sm Flat/Fill Danger, subtitle | `properties.tsx` |
| Lead group/fallback confirms → `.bp-modal-footer`; group chrome Sm; rename close → `IconButton` | `lead-properties.tsx` |
| `RuleSection` drag/delete/reorder → `IconButton` Sm Flat | `rule-section.tsx` |
| `EditorPanel` `onClose` → kit `CloseBtn`; workspace library/properties wired | `editor-panel.tsx`, `workspace.tsx` |
| Removed node button size/hover overrides; dropped forced `iconSize={16}`; actions width `auto` when visible | `automation-node.tsx`, `automation-node-actions.tsx`, `automation-node.css` |
| Deduped panel CSS; port card spacing without control overrides | `styles.css` |
| Create/rename Size.Sm + `noValidate` (group 1 follow-up) | `automations-screen.tsx` |

### Preserved (explicit)

- Stable port IDs (`addNodePort` / existing ids)
- Connected-port confirmation + `canRemovePort` minimum counts
- Ordering / drag handlers (`application/hrm-rule`)
- Branch reconciliation via existing `reconcilePortBranches` call sites
- Action / condition / trigger settings and add controls (text Flat buttons retained)
- Diagram handle geometry (custom RF handles kept; only kit-control impersonation CSS removed)

### Remaining (later groups / browser)

- Library search/categories/empty (group 3)
- Broader node card chrome / menus (group 4) beyond kit-button override removal
- Canvas tools (group 5)
- Other modals (group 6)
- Simulation panel internals (group 7)
- Browser visual PASS at required viewports

## 6. DS components used

### Group 1
`Modal` (`bottomSlot`, `title`, `subtitle`, `size`), `Button` (`Type.Flat` / `Type.Fill`, `Size.Sm`, `Color.Danger`, `htmlType="submit"`, `form`), `IconButton`, `Input` (`error`, `hintError`, `required`, `autoFocus`), `Alert`, `Text`, `Table` (unchanged list).

### Group 2 (additional / normalized)
`IconButton` (`Size.Sm`, `Type.Flat`), `CloseBtn` (`Size.Sm`), `Card` + `CardVariant.Secondary` + compound `Header`/`HeaderText`/`Title`/`Actions`/`Content`, `InputNumber` via `EditorNumber`, `Button` text add (`Size.Sm`, `Type.Flat`, `iconLeft={Plus}`), `Segmented`/`Text`/`Label` unchanged patterns, tokens only in product CSS.

## 7. Validations

- Create/rename: client trim; empty → inline `hintError` «Введите название автоматизации.»; `noValidate` prevents native required balloon from bypassing hint; semantic `required` kept; no blank save.
- Concurrency: `saveAutomation(..., form.expected)` unchanged; conflict still surfaces as Alert.
- Delete / leave-without-save confirmations preserved.
- Port remove: unconnected deletes immediately; connected opens confirm; minimum ports still gated by `canRemovePort`.
- Simulation stop still uses domain `stopSimulation` only for `running`/`waiting`.

## 8. Visual limitations

- No post-fix screenshots or viewport checks in this Cursor session.
- Baseline only: `artifacts/ux-review/01-canvas.png` … `08-narrow-390.png`.
- Do **not** claim footer alignment, port header density, or CloseBtn discoverability visually verified.

## 9. Manual scenario steps (repeatable; honest evidence levels)

Evidence tags: **code** = static/JSX review; **tests** = `npm test`; **browser** = unavailable this session.

1. **Ports (scenario 3)** — Select node → «Входы и выходы» / port editors → delete control is in card header; «Добавить вход/выход» shows text; remove connected port → confirm footer end-aligned. Evidence: **code**. **tests**: existing port domain tests. **browser**: not run.
2. **Rules / conditions / actions (5–7)** — Lead/automation properties → reorder/delete icons are IconButton Sm; add buttons keep visible labels. Evidence: **code**. **browser**: not run.
3. **Parameters (8)** — Wait node duration uses numeric stepper field. Evidence: **code**. **browser**: not run.
4. **Panel close** — Close library / node panel via CloseBtn in Card.Actions. Evidence: **code**. **browser**: not run.
5. **Create/rename follow-up** — Open create form; clear name; submit → inline hintError (not only native balloon); field Size.Sm. Evidence: **code**. **browser**: not run.
6. **Group 1 sim/live** — Still rely on prior code fixes; re-verify in browser when available. Evidence: **code** + prior **tests**/build.

## 10. Technical checks (group 2 — actual Cursor shell outcomes)

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | Pass (exit 0) |
| `npm test` | Pass — **149/149** (`ℹ tests 149` / `ℹ pass 149` / `ℹ fail 0`) |
| `npm run build` | Pass — Next.js 16.3.6 compiled successfully |

## 11. Changed files (group 2 + group 1 follow-ups)

- `components/design-lab/automation/properties.tsx`
- `components/design-lab/automation/lead-properties.tsx`
- `components/design-lab/automation/rule-section.tsx`
- `components/design-lab/automation/editor-panel.tsx`
- `components/design-lab/automation/automations-screen.tsx`
- `components/design-lab/automation/workspace.tsx` (CloseBtn wiring only)
- `components/design-lab/automation/styles.css`
- `components/design-system/automation-node.tsx`
- `components/design-system/automation-node-actions.tsx`
- `components/design-system/automation-node.css`
- `docs/automation-ux-audit.md`

Unchanged intentionally: `condition-editor.tsx`, `automation-properties.tsx`, `editor-field.tsx` (already Size.Sm Flat text adds / `EditorNumber`; consumed via updated `RuleSection`).

No DS package source edits, no dependency changes, no domain rule changes, no overwrite of `artifacts/ux-review/*`, no commits/push.
