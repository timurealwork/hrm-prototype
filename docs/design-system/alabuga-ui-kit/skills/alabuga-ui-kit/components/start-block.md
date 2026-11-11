# StartBlock

Export: `StartBlock`

Docs: `/components/start-block`

Group: UI Kit

Props source: docs

## When to use

Составной блок начала раздела с поиском, действиями и вкладками. API: StartBlock.Header, Toolbar, Search, Actions, Tabs, Content. sticky закрепляет блок в ближайшей области прокрутки; stickyOffset задаёт отступ в px; elevated позволяет явно управлять тенью. По умолчанию тень появляется после закрепления при прокрутке. См. [паттерн композиции](../references/compound-card-start-block.md).

## Do not use when

Самостоятельная карточка контента — Card. Встроенную панель Table не дублируйте без требования продукта.

## Related

- [card](card.md)
- [app-layout](app-layout.md)
- [input](input.md)
- [tab](tab.md)

## Props

| Prop                                                   | Type                   | Default                       | Description                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `size`                                                 | "xs" \| "sm" \| "md"   | `"md"`                        | Размер поверхности и отступы Card. Размеры вложенных Input, Button и Tab задаются отдельно.                                                                                                                                                                                                                  |
| `variant`                                              | "basic" \| "secondary" | `"basic"`                     | Вариант поверхности Card.                                                                                                                                                                                                                                                                                    |
| `padding`                                              | CardPadding            |                               | Переопределение вертикальных отступов Card.                                                                                                                                                                                                                                                                  |
| `title / subtitle`                                     | ReactNode              |                               | Сокращённая запись шапки. При использовании StartBlock.Header передайте Text непосредственно в JSX.                                                                                                                                                                                                          |
| `titleProps`                                           | CardTextProps          | `{ variant: TextVariant.H1 }` | Настройки Text для сокращённой записи title. В Header типографика задаётся на самом Text.                                                                                                                                                                                                                    |
| `subtitleProps`                                        | CardTextProps          |                               | Настройки Text для сокращённой записи subtitle.                                                                                                                                                                                                                                                              |
| `actionSlot`                                           | ReactNode              |                               | Действия рядом с сокращённым title. В compound API разместите их внутри Header; actionsSlot располагается у поиска.                                                                                                                                                                                          |
| `children`                                             | ReactNode              |                               | Секции и произвольные элементы в порядке JSX. Подкомпоненты не переставляются автоматически.                                                                                                                                                                                                                 |
| `hoverable`                                            | boolean                | `false`                       | Наследуется от Card. Включает эффект наведения независимо от тени закрепления.                                                                                                                                                                                                                               |
| `sticky`                                               | boolean                | `false`                       | Закрепляет блок у верхней границы ближайшей области прокрутки. После начала прокрутки и достижения этой границы автоматически включает тень.                                                                                                                                                                 |
| `stickyOffset`                                         | number                 | `0`                           | Отступ закреплённого блока от верхней границы области прокрутки в пикселях. Например, 64 для другого закреплённого элемента внутри той же области.                                                                                                                                                           |
| `elevated`                                             | boolean                |                               | Явно включает или выключает тень shadow-header, в том числе без sticky. undefined оставляет автоматическое управление при sticky.                                                                                                                                                                            |
| `Header / Toolbar / Search / Actions / Tabs / Content` | StartBlockSectionProps |                               | Подкомпоненты расположения. Принимают children, className, style, HTML-атрибуты и ref. Header — шапка; Toolbar — строка инструментов; Search — растягиваемая область; Actions — действия справа; Tabs — переносимая строка; Content — свободное содержимое. Состояние вложенных элементов задаёт приложение. |
| `searchSlot`                                           | ReactNode              |                               | Совместимость с прежним API. Для новой композиции используйте StartBlock.Search внутри Toolbar.                                                                                                                                                                                                              |
| `actionsSlot`                                          | ReactNode              |                               | Совместимость с прежним API. Для новой композиции используйте StartBlock.Actions внутри Toolbar.                                                                                                                                                                                                             |
| `tabsSlot`                                             | ReactNode              |                               | Совместимость с прежним API. Для новой композиции используйте StartBlock.Tabs. Именованные слоты выводятся перед children.                                                                                                                                                                                   |
| `className / style / HTML-атрибуты`                    | CardProps              |                               | Передаются корневому Card. Не передавайте слот либо передайте null/false, чтобы убрать секцию и её отступы.                                                                                                                                                                                                  |

## Example

```tsx
import {
  StartBlock,
  Input,
  Text,
  TextVariant,
  Size,
} from "@games-alabuga/ui-kit";

<StartBlock sticky>
  <StartBlock.Header>
    <Text as="h2" variant={TextVariant.H1}>
      Проекты
    </Text>
  </StartBlock.Header>
  <StartBlock.Toolbar>
    <StartBlock.Search>
      <Input size={Size.Sm} placeholder="Поиск" aria-label="Поиск проектов" />
    </StartBlock.Search>
  </StartBlock.Toolbar>
</StartBlock>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
