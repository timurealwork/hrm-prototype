# Аудит UX/UI автоматизаций

Дата: 2026-11-15
Пакет: `@games-alabuga/ui-kit-dev-redesign` (снимок документации 0.0.324)
Браузер: **недоступен** в этой сессии Cursor (нет Playwright/Puppeteer/Chrome DevTools MCP). Базовые `artifacts/ux-review/*.png` **не** перезаписывались. Визуальный PASS **не** заявляется.

## Контрольные точки / авторство

| Элемент | Значение |
| --- | --- |
| Чекпоинт групп 1+2 | `007171eb1dc7414dd2e74a5da0ec5562cf4d3100` |
| Implemented-by (1–3 + ds-final) | Cursor |
| Reviewed-by (все группы и доработки) | Codex (принято по коду и доступным проверкам) |
| Группа 3 | Реализация + rework1/2 + **ds-final** (Card/Separator/late focus consume); **принято Codex по коду и доступным проверкам** |
| Чекпоинт заключительной реализации | `382277b2d66abd190194248545d62b03eb4c48e2` |

## 1. Нормы Alabuga DS (кратко)

| Элемент | Правило |
| --- | --- |
| Primary | `Button` `Type.Fill` `Size.Sm` (`Danger` для деструктивного confirm) |
| Secondary | `Type.Flat` (в HRM **не** `Outline`) |
| Icon-only (canvas / node) | `IconButton` `Size.Sm` `Type.Flat` |
| Top action toolbar icons | `Button` `iconOnly` `Size.Sm` (тот же `--size-btn-sm-h`, что у text Button) |
| Sidebar actions | `Button` / `IconButton` / `ButtonDrop` / `CloseBtn` **`Size.Xs`** |
| Закрытие панели | kit `CloseBtn` Xs |
| Диалоги | kit `Modal` + `bottomSlot` + футер **Sm** |
| Карточки секций | kit `Card` Xs Secondary; группы правил — `AccordionBlock` Secondary Xs |
| Подсказки правил | kit `Tooltip` + `IconButton` Info Xs |
| Разделители | kit `Separator` (`margin` / `width` / `rotate`) |
| Токены | `--generic-spacing-*`, `--line-*`, `--background-*`, `--text-*`; без raw px на geometry контролов |

## 2. Группы реализации

| Группа | Область | Статус |
| --- | --- | --- |
| **1** | Закрытие симуляции, выход из live-run, футеры модалок, create/rename | **Принято Codex** @ `007171e…` |
| **2** | Свойства/порты/правила, CloseBtn, снятие CSS-подмены kit на нодах | **Принято Codex** @ `007171e…` |
| **3** | Live-сцена vs draft, библиотека, единый delete confirm, measured fit, Table симуляции, полосы validation/live | **Принято Codex** @ `382277b` |
| 4–8 | Дальнейший chrome нод / connect / финальная согласованность | Проверено статически; известные подтверждённые дефекты устранены; визуальные ограничения — §13 |

## 3. Матрица из 12 сценариев

Уровни доказательств: **static** = разбор JSX/CSS/хелперов; **tests** = `npm test` (рантайм/хранилище/валидация + UI-хелперы); **browser** = недоступен.

| # | Сценарий | Группа | Состояние | Доказательство |
| --- | --- | --- | --- | --- |
| 1 | Создать / настроить ноды | 2–3 | Библиотека: home снова даёт **«Блок процесса»** (lead) click+drag + навигаторы разделов; search/empty сохранены | static + tests (`primaryKinds=['lead']`) · browser нет |
| 2 | Копировать / удалить ноды | 1+3 | Единый `requestDelete` / `onBeforeDelete` → Modal; края чистятся; undo через history | static + tests (delete intent) · browser нет |
| 3 | Порты | 2 | Header delete, text add, footer; kit Card Xs | static · browser нет |
| 4 | Соединения | — | Inspected: `connectionIssue` + Alert; chrome-бага без browser не зафиксировано | static only |
| 5–7 | Правила / условия / действия | 2+ds-final | Framed `RuleSection` → kit Card; embedded unframed layout-only; группы lead → Card; drag/reorder/collapse/confirm сохранены | static · browser нет |
| 8 | Параметры | 2+rework | Duration→InputNumber; set-field clear; **time triggers → DateTimeField Sm** (ISO/Москва) | static + tests · browser нет |
| 9 | Save / publish | — | Семантика storage/concurrency **не менялась** | tests · Preserved |
| 10 | Симуляция / журнал | 1+3+ds-final | Live metadata/Table; focus **consume after rAF + fresh measure**; validate в live disabled | static + tests (plan + late-consume lifecycle) · browser нет |
| 11 | Undo / redo | — | Есть; locked в live/sim; delete confirm → history | static · Preserved |
| 12 | Модалки | 1–3 | Футеры; process/JSON Size.Sm; host leave footer | static · browser нет |

Legacy-виды блоков (`automation` / `start` / `trigger` / `action` / `approval` / `wait-field` и пр.): редакторы в `properties.tsx` / `lead-properties.tsx` / `automation-properties.tsx` сохранены; библиотека не обязана их все экспонировать. Контролы не удалялись.

## 4. Подсчёт находок (области vs уникальные)

Не суммировать «области проходов» как уникальные дефекты: один дефект мог фигурировать в нескольких группах/rewiew.

| Проход | Области / пункты прохода | Подтверждённые пункты исправлений | Исправлено | Осталось в scope |
| --- | --- | --- | --- | --- |
| Группа 1 | 4 | 4 | 4 | 0 |
| Группа 2 | 8 | 8 | 8 | 0 |
| Группа 3 (Codex A–F) | 6 областей | 6 | 6 | 0 |
| Rework1 (Codex) | 5 | 5 | 5 | 0 |
| Rework2 (Codex review2) | 4 | 4 | 4 | 0 |
| **ds-final** (Codex notes) | **3 области** (Card surfaces; true Separator; late focus consume) | **3** | **3** | **0** |
| Полоса validation в live | — | — | Уже было `!liveRun` — **пропущено** по уточнению Codex | — |

В таблице считаются пункты задач внутри каждого прохода. Повторные доработки могут относиться к той же области, поэтому общего числа уникальных продуктовых дефектов из этих чисел не выводим. Подтверждённых открытых P0/P1/P2 по завершённому статическому ревью не осталось. Это не утверждение о проверке отрисованного интерфейса.

UI-хелпер тесты: **8** в `automation-workspace-ui.test.ts` (было 7; + late-consume lifecycle).
Существующий runtime suite не покрывает hover/скриншоты. Focus UI в browser **не** тестировался — покрыта модель `advanceFocusFitPlan` + контракт «consume after measure».

## 5. Группа 3 + rework + ds-final — что сделано

### A–F + rework1/2 (кратко, ранее)

Live-сцена vs draft; library `primaryKinds`; единый delete; measured fit; Table симуляции; validation vs live; set-field clear; node tokens; DateTimeField; focus plan без stale replay.

### ds-final — конкретные замены

| # | Было | Стало |
| --- | --- | --- |
| 1 | `RuleSection` framed: raw `<section>` + CSS border/radius/padding/background (и tone-border overrides) | kit `Card` `Size.Xs` `CardVariant.Secondary` + `Card.Header` / `Card.Actions` / `Card.Content`; тон через `Label` Color |
| 2 | Lead rule groups: raw `<section class="bp-rule-group">` + handmade card CSS | kit `Card` + `Header`/`Actions`/`Content`; collapse/ButtonDrop/reorder/confirm сохранены |
| 3 | Embedded условия/действия/выход внутри группы: вложенные card-lookalikes / border-strip CSS | `framed={false}` — layout-only `<section class="bp-rule-section-plain">`, без nested Card |
| 4 | `automation-properties`: `<div class="bp-divider" role="separator">` | kit `Separator` `margin`/`width` |
| 5 | Canvas tools: `<span class="bp-tool-separator">` + CSS width/background | kit `Separator` `rotate` + composition `className` align; handmade fill CSS убран |
| 6 | `.bp-no-match` handmade `border-top` | kit `Separator` перед блоком; layout-only `.bp-no-match` |
| 7 | Focus effect: `advanceFocusFitPlan` **до** rAF → consume при cancel / fresh `ready=false` | rAF → cancel-token → `measureFrame()` → **затем** `advanceFocusFitPlan(..., fresh.ready)` → fit |

## 6. DS-компоненты и осознанные отступления

**Использовано:** Modal, Button, IconButton, CloseBtn, Input (+clearable), TextArea, Table, Text, Alert, Card (+compound), Separator, ListItem, InputNumber/EditorNumber, Segmented, DateTimeField, Label, ButtonDrop, CheckBox.

**Отступления (обоснованные):**

1. **RF-ноды / handles** — в DS нет graph-примитива; кастомный chrome с line/spacing tokens. Не Card elevation / не `--shadow-popover`.
2. **`.bp-modal-footer`** — DS `bottomSlot` без flex action-row.
3. **Plug для empty library** — нет minimal/compact в public types → Text+Button.
4. **Переходы 180ms** на ноде — diagram chrome; `prefers-reduced-motion: reduce` обнуляет.
5. **`.bp-tool-separator`** — только composition align/`flex-shrink` на kit Separator; не redraw линии.
6. **`.bp-editor-panel` / header border** — composition на kit Card панели; не lookalike отдельной карточки правил.

**Скан lookalike после ds-final:** в automation UI нет `bp-divider` handmade fill; framed rule/group surfaces = kit Card; RF handles — допустимое исключение.

## 7. Повторные состояния контролов (static, без browser)

| Контрол / поверхность | Normal | Selected / pressed | Hover | Focus-visible | Disabled | Error / empty |
| --- | --- | --- | --- | --- | --- | --- |
| Button Fill/Flat Sm | kit default | kit | kit (не переопределяем) | kit | `disabled` на validate live, reorder first/last, entry | — |
| IconButton Sm Flat | kit | `aria-pressed` map | kit | kit | zoom min/max, order ends | — |
| Input / Select / Number / DateTimeField Sm | kit | kit | kit | kit | condition ops без field | empty placeholders / clearable library |
| Label tone (condition/action/output) | Info/Action/Secondary | — | — | — | — | — |
| Card Xs Secondary (rule/group/port) | kit surface | — | `hoverable` не включали | — | — | empty condition row + Flat add |
| Separator | kit line | — | — | — | — | — |
| Modal Sm | open/close | — | — | kit | — | confirm copy |
| Table sim | embedded rows | — | — | — | — | empty leads без crash |
| RF node chrome | tokens | `data-selected` | CSS transition | — | locked live | `data-issue` |

Hover/focus rings **визуально не подтверждены** в browser — опора на kit defaults + отсутствие product CSS override на эти состояния.

## 8. Инварианты домена (не менялись)

Save/publish concurrency (`expected`), validateAutomation семантика, port topology, simulation runtime, undo history semantics, data-loss guards — без изменений бизнес-правил. Без правок DS source, зависимостей, domain-rule файлов, agents, stage/commit/push.

## 9. Технические проверки (отдельные процессы, exit code)

| Команда | Exit | Результат |
| --- | --- | --- |
| `npx tsc --noEmit` | **0** | Pass |
| `npm test` | **0** | **157/157** pass (8 UI-helper tests, +late-consume) |
| `npm run build` | **0** | Next.js 16.3.6 compiled successfully |

## 10. Viewport / browser (честно)

| Проверка | Статус |
| --- | --- |
| 1024 / 1280 / 1440 / 1920 layout | **Не выполнена в browser** |
| narrow 700 / 390 | **Не выполнена в browser** |
| Измеренный fit в живом DOM | Unit-модель + ResizeObserver в коде; visual confirm нет |
| Late focus consume в UI | Unit lifecycle; DOM rAF/cancel **не** browser-verified |
| Hover / focus rings / скриншоты | **Не выполнены** |

## 11. Файлы (исчерпывающий список по группам)

### Группы 1–2 (принято @ `007171e…`; не полный diff здесь)

Входили workspace/chrome/modal/footer/CloseBtn/node CSS kit-overrides и связанные automation UI файлы на том чекпоинте.

### Группа 3 + rework1 + rework2 + ds-final (текущее дерево Cursor)

- `components/design-lab/automation/workspace.tsx`
- `components/design-lab/automation/canvas.tsx` — measured fit; **late focus consume**; kit Separator в toolbar
- `components/design-lab/automation/simulation-panel.tsx`
- `components/design-lab/automation/properties.tsx`
- `components/design-lab/automation/automation-properties.tsx` — DateTimeField; kit Separator
- `components/design-lab/automation/lead-properties.tsx` — kit Card groups; unframed nested; Separator перед no-match; set-field clear
- `components/design-lab/automation/rule-section.tsx` — kit Card framed / plain unframed
- `components/design-lab/automation/condition-editor.tsx` — `framed={!embedded}` (без nested Card)
- `components/design-lab/automation/editor-panel.tsx`
- `components/design-lab/automation/styles.css` — сняты card-lookalike / handmade divider styles; composition tokens
- `components/design-lab/funnel-builder.tsx` (только leave-modal footer)
- `components/design-system/automation-node.css`
- `lib/automation/library-search.ts`
- `lib/automation/workspace-ui.ts`
- `app/proto/lidy/crud-lidov/automation-workspace-ui.test.ts` — + late-consume lifecycle
- `docs/automation-ux-audit.md`

Без stage/commit/push.

## 12. Ручные шаги (когда появится browser)

1. Live journal → клик по шагу на опубликованной схеме ≠ draft → фокус/подписи из snapshot.
2. Библиотека: `ё`/`е`, trim, clear, empty, drag+click, lock; home primary lead.
3. Delete: trash / Delete / sidebar → один Modal; Cancel; Confirm + Undo.
4. Fit при library+properties; mid/narrow overlays — deferred fit после открытия площади.
5. Focus: клик ноды при узкой панели → после расширения fit; быстрый A→B не теряет B; resize не replay.
6. Rules: collapse group, drag/reorder actions/conditions, remove confirm; nested unframed без двойной рамки.
7. set-field: смена поля → пустой редактор; DateTimeField Sm.
8. Симуляция: Table labels; Sm поля.

## 13. Остаток после статического аудита (ds-final)

### P0 / P1

Нет открытых подтверждённых дефектов из `ds-final-notes.txt` после правок Cursor.

### Inspected, не баг

| Наблюдение | Evidence | Вердикт |
| --- | --- | --- |
| Connect → Alert | `canvas.tsx` `onConnectEnd` | Осмысленно; без browser не P2 |
| RF keyboard move | RF default | Не баг |
| Нижняя validation в live | `showIssues && !liveRun` | Уже закрыто |
| Native datetime | grep `datetime-local` в automation UI | **0** |
| Nested framed Card | lead groups embed `framed={false}` | Намеренно |

### Ограничения evidence

Viewport 1024/1280/1440/1920/700/390 и визуальный Card/Separator/focus в UI — **не** browser-verified. Unit покрывает измерения, `advanceFocusFitPlan` и контракт late-consume; не DOM layout kit Card.

## 14. Заключение ревью Codex

Реализацию выполнял реальный Cursor Agent CLI; Codex формировал задачи, проверял diff и возвращал решения на доработку. Использован внутренний скилл Alabuga. Сторонние UX/UI-скиллы и новые зависимости не применялись.

Контрольные коммиты реализации: `007171eb1dc7414dd2e74a5da0ec5562cf4d3100` и `382277b2d66abd190194248545d62b03eb4c48e2`. Оба содержат `Implemented-by: Cursor` и `Reviewed-by: Codex`. Git push не выполнялся. Исходные посторонние untracked-артефакты не включены.

### Доказательства приёмки

| Требование | Фактическое доказательство |
| --- | --- |
| Вся фича и 12 сценариев | Прочитаны все файлы компонентов автоматизации, общие ноды, host-dialog и связанные модель/порты/хранение/runtime/валидация; матрица §3. |
| Дизайн-система | Публичные типы версии 0.0.324; Card/Separator/DateTimeField/Table/CloseBtn/IconButton вместо аналогов; скан без Outline, iconSize, нативных datetime и raw table/control. |
| Сохранение функциональности | Runtime/storage/validation/model и зависимости без изменений; интерфейсные сбросы и подтверждения отдельно проверены по diff. |
| Технические проверки | Codex независимо выполнил npx tsc --noEmit (exit 0) и npm test (157/157, exit 0). Проверен фактический вывод отдельного npm run build Cursor: BUILD_EXIT=0, Next.js 16.3.6. |
| Возврат на доработку | Фиксированные размеры fit; snapshot-метаданные; старое typedValue; пропавший primary library item; повтор/потеря focus-request; самописные Card/Separator. Исправления проверены повторно. |
| Интерактивные состояния | Normal/selected/error/empty проверены по JSX и моделям; disabled/hover/focus опираются на kit-компоненты и токены. Фактический keyboard focus, hover/rings, порядок фокуса модалок и геометрия DOM не проверены в браузере. |
| Визуальная приёмка | Все 8 исходных screenshots просмотрены Codex как baseline. Новых скриншотов нет; 1024, 1280×800, 1440×900, 1920×1080 и narrow требуют отдельного визуального подтверждения. Отсутствие браузера заранее разрешено как ограничение, а не скрытый PASS. |

### Полный состав файлов по сравнению с исходным состоянием

- `app/proto/lidy/crud-lidov/automation-workspace-ui.test.ts`
- `components/design-lab/automation/automation-properties.tsx`
- `components/design-lab/automation/automations-screen.tsx`
- `components/design-lab/automation/canvas.tsx`
- `components/design-lab/automation/editor-panel.tsx`
- `components/design-lab/automation/lead-properties.tsx`
- `components/design-lab/automation/properties.tsx`
- `components/design-lab/automation/rule-section.tsx`
- `components/design-lab/automation/simulation-panel.tsx`
- `components/design-lab/automation/styles.css`
- `components/design-lab/automation/workspace.tsx`
- `components/design-lab/funnel-builder.tsx`
- `components/design-system/automation-node-actions.tsx`
- `components/design-system/automation-node.css`
- `components/design-system/automation-node.tsx`
- `docs/automation-ux-audit.md`
- `lib/automation/library-search.ts`
- `lib/automation/workspace-ui.ts`

## 15. Follow-up UI refinements (после Codex accept @ `382277b`)

Implemented-by: Cursor · Reviewed-by: pending Codex · **не закоммичено**

### 15a → 15b (accordion/label/zoom override)

| # | Требование | Исход |
| --- | --- | --- |
| A | Panel close = Button iconOnly X Xs Flat Secondary | `CloseBtn` убран из EditorPanel; модалки без изменений |
| B | Label compact muted | `Size.Xs` `Type.Flat` `Color.Secondary`; sentence case; **15c** `min-block-size: var(--size-btn-xs-h)` → **32px** (native Label Xs ~24px ≠ Button Xs) |
| C | Info inside Label | `iconRight={Info}` + Tooltip; `role="button"` + tabIndex/keyboard |
| D | Accordion title L / actions R | `titleProps` + `.bp-accordion-actions`; RuleSection AccordionBlock; stable `key={item.id}` |
| E | Zoom separators | оба сняты; zoom gap `--generic-spacing-3` |
| F | Spacing **15c** | **4 / 6 / native8 / 16 / 24** (fields 10→6 чтобы < Accordion Xs pad 8) |
| G | Sidebar icon-only 32px | Rule/port/case header: `Button iconOnly Size.Xs` (не IconButton Xs ~16 content); canvas IconButton Sm без изменений |

### Иерархия отступов 15c (resolved `kit.css`)

| Уровень | CSS var | Token | px |
| --- | --- | --- | --- |
| caption→field | `--bp-gap-label` | `--generic-spacing-1` | **4** |
| related fields | `--bp-gap-fields` | `--generic-spacing-2` | **6** |
| AccordionBlock Xs pad | kit `p-3` | `--generic-spacing-3` | **8** |
| cards / groups / lists | `--bp-gap-cards` | `--generic-spacing-7` | **16** |
| major sections | `--bp-gap-sections` | `--generic-spacing-11` | **24** |
| Label / Button Xs height | `--size-btn-xs-h` | `--generic-spacing-13` | **32** |

Причина `bp-rule-label` min-block-size: в kit нет Label-варианта ровно 32px без Md; Xs≈24, Sm≈28, Button Xs=32 — выравнивание одним существующим button-token, без px/font/color overrides.

### DS API limits (честно)

- `AccordionBlock` всегда оборачивает `title` в Text `as="h2"` — Label+Tooltip оказывается children заголовка (валидный span, но не идеальная семантика).
- `Label.onClick` типизирован как `() => void`; click останавливается на публичном `Tooltip.Trigger.onClick`. PointerDown и Enter/Space обрабатываются отдельно. Нажатие Info не сворачивает аккордеон.
- Нет controlled `open` у установленного AccordionBlock — только `defaultOpen` + stable `key`.

### Hover trash

`automation-node.css` **не менялся** (stable slot).

### Checks (15c geometry)

| Команда | Exit |
| --- | --- |
| `git diff --check` | **0** |
| `npx tsc --noEmit` | **0** |

Функциональный рефактор ранее: test 157/build 0. Browser — **нет** visual PASS.

### Файлы 15c

`rule-section.tsx`, `properties.tsx`, `lead-properties.tsx` (import cleanup), `styles.css`, `docs/automation-ux-audit.md`

### Заключительное ревью пользовательских уточнений

Реализация Cursor, проверка Codex. Проверены все последние уточнения: стабильный слот trash; Sidebar Button Xs и Header toolbar Sm; обычный Button с X вместо CloseBtn; AccordionBlock для групп/триггеров/действий на surface без бордера; заголовки слева, действия справа; приглушённый Label Xs в обычном регистре с Info внутри и высотой32px; gap-иерархия4/6/8/16/24; zoom без разделителей с gap8px.

Последняя отдельная доработка: остановка click на Tooltip.Trigger, чтобы подсказка не переключала аккордеон. Codex независимо выполнил tsc (exit0), npm test (157/157, exit0), diff-check (exit0) после всех правок. Сборка функционального рефактора подтверждена выводом Cursor (exit0); последние изменения размеров/props проверены типизацией и тестами. Визуальное подтверждение — по-прежнему ограничение, browser не использовался.
