# AccordionBlock

Export: `AccordionBlock`

Docs: `/components/accordion-block`

Group: Navigation

Props source: docs

## When to use

AccordionBlock — Block с раскрытием как у Accordion: размеры xs/sm/md (padding), gap 8px, без собственной рамки. Шапка, описание и прогресс всегда на виду; вложенный контент плавно выезжает. Рамку можно добавить через className.

## Props

| Prop            | Type                 | Default | Description                                                                                                                                                                                                                            |
| --------------- | -------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`         | string               |         | Заголовок панели                                                                                                                                                                                                                       |
| `description`   | ReactNode            |         | Описание под заголовком, выровнено с title. Всегда видно. Строка рендерится как абзац B2 и переносится на несколько строк                                                                                                              |
| `progress`      | number               |         | Прогресс 0–100. Полоска заполняется с анимацией, процент показывается в скруглённом label                                                                                                                                              |
| `labelPosition` | "end" \| "top"       | `end`   | Позиция скруглённого label с процентом: справа от полоски или над ней                                                                                                                                                                  |
| `children`      | ReactNode            |         | Контент, который плавно выезжает при раскрытии. Несколько детей — колонка с gap 8px                                                                                                                                                    |
| `headSlot`      | ReactNode            |         | Слот сразу после заголовка: бейджи, действия и другие компоненты. Клик по слоту не переключает панель                                                                                                                                  |
| `titleProps`    | AccordionTextProps   |         | Пропсы для Text заголовка: `variant`, `weight`, `color`, `shade`. Если передать `color` или `shade`, дефолтный hover отключается. Свой hover можно задать через `hoverClassName`.                                                      |
| `subtitleProps` | AccordionTextProps   |         | Пропсы для Text описания (`description`): `variant`, `weight`, `color`, `shade`. Работают, когда description — строка. Если передать `color` или `shade`, дефолтный hover отключается. Свой hover можно задать через `hoverClassName`. |
| `size`          | "xs" \| "sm" \| "md" | `md`    | Размер панели: padding (xs: 8px, sm: 14px, md: 20px)                                                                                                                                                                                   |
| `variant`       | basic, secondary     | `basic` | Вариант оформления Block: фон и скругление. Рамку Block не рисует — её можно добавить через className                                                                                                                                  |
| `disabled`      | boolean              |         | Отключает раскрытие панели                                                                                                                                                                                                             |
| `defaultOpen`   | boolean              | `false` | Начальное состояние раскрытия вложенного контента                                                                                                                                                                                      |
| `className`     | string               |         | Дополнительный класс корневого Block                                                                                                                                                                                                   |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
