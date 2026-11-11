# Accordion

Export: `Accordion`

Docs: `/components/accordion`

Group: Navigation

Props source: docs

## When to use

Accordion раскрывает и скрывает связанный контент внутри компактной панели.

## Props

| Prop              | Type               | Default | Description                                                                                                                                                                          |
| ----------------- | ------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`           | string             |         | Заголовок панели                                                                                                                                                                     |
| `children`        | ReactNode          |         | Контент, который раскрывается внутри панели                                                                                                                                          |
| `subtitle`        | ReactNode          |         | Дополнительное описание под заголовком                                                                                                                                               |
| `titleProps`      | AccordionTextProps |         | Пропсы для Text заголовка: `variant`, `weight`, `color`, `shade`. Если передать `color` или `shade`, дефолтный hover отключается. Свой hover можно задать через `hoverClassName`.    |
| `subtitleProps`   | AccordionTextProps |         | Пропсы для Text подзаголовка: `variant`, `weight`, `color`, `shade`. Если передать `color` или `shade`, дефолтный hover отключается. Свой hover можно задать через `hoverClassName`. |
| `headSlot`        | ReactElement       |         | Дополнительный элемент справа в заголовке                                                                                                                                            |
| `iconLeft`        | LucideIcon         |         | Иконка слева от заголовка                                                                                                                                                            |
| `position`        | start, mid, end    | `start` | Позиция панели в группе, влияет на скругления и разделитель                                                                                                                          |
| `chevronPosition` | left, right        | `right` | Положение шеврона относительно заголовка                                                                                                                                             |
| `disabled`        | boolean            |         | Отключает раскрытие панели и элементы в headSlot                                                                                                                                     |
| `className`       | string             |         | Класс внутреннего контейнера панели                                                                                                                                                  |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
