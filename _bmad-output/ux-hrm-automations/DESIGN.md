---
name: HRM Automations
status: final
updated: 2026-11-08
sources:
  - imports/requirements.md
  - .memlog.md
ui-system: '@games-alabuga/ui-kit-dev-redesign'
description: Visual contract for the local HRM process builder, inherited from the connected UI kit.
colors:
  canvas: 'var(--background-basic-background-page)'
  surface: 'var(--background-basic-generic)'
  surface-muted: 'var(--background-basic-generic-medium)'
  text: 'var(--text-basic-primary)'
  text-secondary: 'var(--text-basic-secondary)'
  accent: 'var(--text-brand-heavy)'
  accent-surface: 'var(--background-brand-light-default)'
  border: 'var(--line-basic-generic)'
  selected-border: 'var(--line-brand-heavy)'
  error-surface: 'var(--background-danger-light-default)'
  success-surface: 'var(--background-positive-light-default)'
  waiting-surface: 'var(--background-warning-light-default)'
typography:
  heading:
    note: 'UI kit Text h4, bold'
  body:
    note: 'UI kit Text default'
  metadata:
    note: 'UI kit Text secondary text role'
rounded:
  panel: 'var(--radius-scale-3xl)'
spacing:
  compact: 'var(--generic-spacing-3)'
  control: 'var(--generic-spacing-5)'
  section: 'var(--generic-spacing-7)'
  canvas-unit: 'var(--generic-spacing-20)'
components:
  header:
    background: '{colors.surface}'
    gap: '{spacing.control}'
  library:
    background: '{colors.surface}'
    gap: '{spacing.compact}'
  canvas:
    background: '{colors.canvas}'
  workflow-node:
    background: '{colors.surface}'
    foreground: '{colors.text}'
    border: '{colors.border}'
    radius: '{rounded.panel}'
  inspector:
    background: '{colors.surface}'
    gap: '{spacing.section}'
  validation:
    background: '{colors.error-surface}'
  simulation:
    background: '{colors.surface}'
  confirmation:
    note: 'UI kit Modal and Button variants'
  json-view:
    background: '{colors.surface-muted}'
---

## Brand & Style

Рабочий инструмент внутри HRM. Визуальный язык наследуется от подключённой дизайн-системы и соседнего CRUD воронок. Канонические значения цветов, шрифтов, размеров, состояний и радиусов принадлежат UI kit. Ссылки на CSS-переменные во frontmatter применяют правило наследования дизайн-системы из спецификации DESIGN.md.

[Предыдущий редактор](imports/previous-editor.png) показывает причины пересмотра композиции — перегруженную шапку, повторяющиеся инструкции и постоянную пустую панель. В новой композиции каждое выделенное место обслуживает действие автора процесса. При расхождении с визуальным референсом действуют DESIGN.md и EXPERIENCE.md.

## Colors

Холст использует {colors.canvas}, узлы и панели — {colors.surface}. Основной текст использует {colors.text}, дополнительные подписи — {colors.text-secondary}. Активное выделение использует {colors.selected-border} и {colors.accent}.

Ошибки, успешное выполнение и ожидание используют {colors.error-surface}, {colors.success-surface} и {colors.waiting-surface} вместе с текстом состояния и иконкой. Тип блока определяется названием и иконкой. Текущая тема приложения определяет значения всех цветов. Для текста и рабочих границ целевые контрасты составляют 4.5 к 1 и 3 к 1 соответственно, их проверяют при визуальном QA в обеих темах.

## Typography

Название процесса использует {typography.heading.note}. Подписи блоков, поля и журнал используют {typography.body.note}. Метаданные используют {typography.metadata.note}. Длинные названия переносятся в инспекторе, на узле получают ограничение строк с доступным полным именем.

## Layout & Spacing

Компактная шапка содержит возврат к воронке, название процесса и переключение сохранённых процессов. Статус сохранения и основная кнопка стоят справа. Инструменты холста располагаются отдельной строкой.

Тело состоит из сворачиваемой библиотеки слева, холста в центре и контекстного инспектора справа. Инспектор появляется для выбранного элемента. Результаты проверки и симуляции занимают открываемую рабочую панель. Между связанными контролами применяется {spacing.compact}, внутри формы — {spacing.control}, между разделами — {spacing.section}.

Основное направление процесса — сверху вниз. Входные порты находятся сверху, выходные снизу. Вертикальная автоматическая раскладка учитывает ветвления. На узком экране библиотека и инспектор открываются по одному, сохраняя рабочую область холста. Это локальный контракт конструктора автоматизаций, существующая схема переходов сохраняет собственную геометрию.

## Elevation & Depth

Разделение рабочих панелей задают фон и {colors.border}. Модальные подтверждения и всплывающие элементы наследуют тени UI kit. Выбранный узел получает границу {colors.selected-border}. Иерархия чтения определяется расположением и типографикой.

## Shapes

Узлы и составные рабочие панели используют {rounded.panel}. Базовые кнопки, поля, селекты, чипы и модальные окна сохраняют геометрию дизайн-системы. Разные типы блоков имеют устойчивую анатомию с иконкой, названием типа, пользовательским названием и состоянием. CONDITION и SWITCH дополнительно показывают подписи выходных ветвей. SPLIT и JOIN различаются иконками разветвления и объединения.

## Components

| Component | Visual contract |
|---|---|
| Header | Название доминирует над статусом. Основная кнопка «Сохранить» справа. Геометрия базовых контролов из UI kit. |
| Toolbar | Компактная группа Undo/Redo, проверки, запуска симуляции, раскладки, JSON и управления холстом. Иконки имеют доступные подписи. |
| Library | Список типов блоков с иконкой и названием. Разделы запуска, логики и действий читаются без длинных описаний. |
| Canvas | Фон {colors.canvas}, токенизированная сетка, связи со стрелками и подписями, миникарта и масштаб по содержимому. |
| Workflow node | Верхняя строка типа и иконки, название, краткие параметры, порты и выделенное состояние. Ошибка и выполнение имеют текстовую метку. |
| Inspector | Вертикальная форма выбранного узла или связи. Отступы {spacing.control}, разделы {spacing.section}. Ошибка находится у поля. |
| Validation | Список проблем с названием узла и текстом исправления. Узлы на холсте имеют соответствующее состояние ошибки. |
| Simulation | Состояние запуска, выбранный тестовый лид, управление, журнал и итоговый снимок данных. Активные узлы и пройденные связи выделены согласованно. |
| Confirmation | UI kit Modal с конкретным объектом удаления и явной опасной кнопкой. |
| JSON view | Отдельная читаемая область схемы с моноширинным представлением и локальной прокруткой. |

## Do's and Don'ts

| Применять | Избегать |
|---|---|
| Токены и базовые компоненты подключённого UI kit | Произвольные HEX, новые шкалы отступов и параллельные стили контролов |
| Подпись результата рядом с его цветовым состоянием | Передача смысла одним цветом |
| Контекстные свойства выбранного элемента | Постоянная пустая панель с повторяющимися инструкциями |
| Краткую помощь при первом действии или ошибке | Дублирование инструкции на холсте и в инспекторе |
| Прямые рабочие действия | Демонстрационные контролы без поведения |
