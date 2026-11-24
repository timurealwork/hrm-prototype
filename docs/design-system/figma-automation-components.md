# Компоненты Figma для автоматизации HRM

Индекс проверенных результатов поиска и примеров в файле [Boris HRM MCP](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=484-2). Ссылки на исходные и итоговые кадры собраны в [покадровой сверке](figma-automation-review.md).

## Где искать

- `0. Да поможет мне Теплов` — подключённая библиотека UI-компонентов и коллекция семантических переменных `Theme`.
- `10. DS | ICONS 2.0` — подключённая библиотека иконок.
- `10. DS | IMAGES` — подключённая библиотека изображений.
- [Page 1](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=0-1) — примеры таблицы, одиночного выбора и панели действий, а также локальный набор [Modal](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=19-17838).
- [Design Fixes](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=171-1887) — примеры компонентов для редакторов и настроек узлов.
- [CURRENT / CAPTURE](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=350-1880) — эталон сценариев, содержимого и композиции.

## Библиотечные компоненты

Ключ относится к опубликованному набору, отдельному компоненту или конкретному варианту, когда найден только пример. Пример открывается в рабочем файле.

| Имя в Figma | Применение | Ключ импорта | Пример |
| --- | --- | --- | --- |
| `App / Desktop` | Основа всех экранов. `Page=Main` для списка, `Page=insidePage` для редакторов. Рабочая область размещается в `<slotContent>` | `e97a6cf969a5b62d1ad08323aa339092eb60bf22` | [Список воронок](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=490-5466) |
| `Button / Main` | Основные, вторичные и иконочные действия | `8bea2d3bb002949364c7600ee65d2b1873ef3ab7` | [246:6497](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=246-6497) |
| `Table` | Основа таблиц воронок и лидов. Заголовки и строки в слотах, вертикальные разделители ячеек списка воронок сняты в экземплярах | `6869e1ed6732f75b38882217abaa7c577ccd24c0` | [Список воронок](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=490-5466) |
| `Headers сolumn` | Заголовки столбцов | `9027f7e520782f4e369b9ec0571c831d1a7b148a` | — |
| `Cell` | Ячейки таблиц | `e913be28f7b41d70c0b31170ac9c274a8a71f9f8` | — |
| `Input` | Поиск и текстовые поля | `f35fbb5536f486d22c57a893c2f9390fac7e755d` | [245:6065](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=245-6065) |
| `Search/Autocomplete` | Поле поиска с иконкой | `05e047f127b90a1626c70c77e243ce00a9ecf8c1` | — |
| `textArea` | Многострочное поле с опциональным счётчиком и ручкой изменения размера | `975a4114c45fe9ca93bf57d68431ac6b70a00080` | — |
| `Selected / Single` | Процесс, статус и другие одиночные значения | `c70d0ee53a6b0d4b7d967d3d26dc15ad1d18fb47` | [5:9106](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=5-9106) |
| `Modal` | Каркас диалогов создания, редактирования и архивации | `d0ce75635e5483503ede8a66d0f39f4262dd4569` | — |
| `Badge` | Индикатор-точка. Варианты размера Xs, Sm и Md | `b7695b3ebbc7cc75a17af9d1ab1e3b02f458552c` | — |
| `Tag` | Текстовый тег с опциональной иконкой | `51887cf8527eb7bf9fdf0a43a5047c2c672e6960` | — |
| `popoverCard` | Кандидат для оболочки выпадающего меню | `1ab861ec5c3033c265f1c6fefcae792070b14556` | — |
| `ListItem` | Кандидат для строк меню | `69e3544b73da0465c6fc501418f70ab40eed51a4` | — |
| `popoveAction` | Плавающая панель действий | `690f6f29c141ec4a55ebf63813fb0a9639238c53` | [14:13955](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=14-13955) |
| `Segmented` | Переключение режимов | `7aefb4f42a6ebee4f3a69af12921da90a1978db1` | [247:7550](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=247-7550) |
| `tabsOverflow` | Вкладки редактора | `8ee9e319382e4cc9c3732cf1692f375f5eadbc38` | [271:3200](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=271-3200) |
| `tabsOverflow.item` | Отдельная вкладка рабочей области. Использованы `Size=Sm` и варианты `Default` / `Selected` | `28a16b21e61acde3b25dc63473fa33768a0dfe9c` | [Схема этапов](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=494-4478) |

У `Button / Main` текст задаётся свойством `textButton`, тип, размер и состояние — вариантами. У `Input` и `Selected / Single` есть отдельные свойства для подписи, плейсхолдера и заполненного значения. Для `Table` проверяйте наличие слотов `slotHeaders` и `slotCell` в выбранном варианте. В `App / Desktop` внутренний layout ограничен шириной 1000 px. Для широких рабочих областей используется центрированный фрейм фиксированной ширины в слоте, чтобы сохранить геометрию таблицы и схем.

## Токены

| Коллекция | Токены, проверенные для флоу |
| --- | --- |
| `Theme` | `background/basic/backgroundPage`, `background/basic/generic`, `background/basic/overlay`, `background/brand/lightDefault`, `text/basic/primary`, `text/basic/complementary`, `text/basic/secondary`, `text/brand/heavy`, `line/basic/generic`, `line/brand/medium` |
| `Spacings` | `generic/spacing-1` (4 px), `generic/spacing-2` (6 px), `generic/spacing-3` (8 px) |
| `Border Radius` | `br/xs-radius` (4 px), `br/md-radius` (8 px) |
| `Typography` | `typography/body/b1/fontSize` (16 px), `typography/body/b2/fontSize` (14 px), `typography/body/b3/fontSize` (12 px) |

Для вторичного текста таблиц подходит `text/basic/complementary`. В тёмной теме `text/basic/secondary` темнее и подходит, например, плейсхолдерам. Для фона выбранных строк и цветных подписей используется `background/brand/lightDefault`.

## Локальные компоненты для флоу

| Компонент | Варианты | Где используется |
| --- | --- | --- |
| [HRM / Этап воронки](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=494-4477) | Масштаб `Обзор` / `100%`, состояние `Обычный` / `Выбран` | [Создание этапов](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=494-4467). Слот содержит редактируемые название, роль и порты |
| [HRM / Узел автоматизации](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=496-8976) | Масштаб `Обзор` / `100%`, состояние `Обычный` / `Выбран` | [Автоматизация найма](https://www.figma.com/design/OpNLr6UH9rlIrgjxOPac2x/Boris-HRM-MCP?node-id=496-8967). Слот содержит редактируемые заголовок, иконку, входы и выходы |
