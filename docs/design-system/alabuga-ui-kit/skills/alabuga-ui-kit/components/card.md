# Card

Export: `Card`

Docs: `/components/card`

Group: UI Kit

Props source: docs

Also exported: `CardVariant`

## When to use

Составная карточка для контента, метаданных и действий. API: Card.Header, HeaderText, Title, Subtitle, Actions, Content, Footer. Title и Subtitle наследуют size ближайшего Card и принимают настройки Text. Порядок секций задаётся JSX; прежние title/subtitle/actionSlot поддерживаются. См. [паттерн композиции](../references/compound-card-start-block.md).

## Related

- [block](block.md)
- [start-block](start-block.md)
- [text](text.md)

## Props

| Prop            | Type                   | Default   | Description                                                                                                                                                  |
| --------------- | ---------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `size`          | "xs" \| "sm" \| "md"   | `"md"`    | Определяет внутренние отступы и плотность карточки.                                                                                                          |
| `variant`       | "basic" \| "secondary" | `"basic"` | Переключает стиль поверхности карточки.                                                                                                                      |
| `padding`       | VerticalPaddingStyle   |           | Позволяет явно переопределить вертикальные отступы.                                                                                                          |
| `title`         | ReactNode              |           | Сокращённая запись заголовка. Для составной карточки используйте Card.Title внутри Card.HeaderText.                                                          |
| `subtitle`      | ReactNode              |           | Сокращённая запись подзаголовка. Для составной карточки используйте Card.Subtitle.                                                                           |
| `titleProps`    | CardTextProps          |           | Пропсы для Text заголовка: `variant`, `weight`, `color`, `shade` (например `color: TextColor.Brand, shade: TextShade.Heavy`). Переопределяют дефолты size.   |
| `subtitleProps` | CardTextProps          |           | Пропсы для Text подзаголовка: `variant`, `weight`, `color`, `shade` (например `color: TextColor.Basic, shade: TextShade.Hint`). Переопределяют дефолты size. |
| `actionSlot`    | ReactNode              |           | Сокращённая запись действий в шапке. В составном API используйте Card.Actions.                                                                               |
| `children`      | ReactNode              |           | Секции и произвольные элементы в порядке JSX. Для тела карточки используйте Card.Content.                                                                    |
| `hoverable`     | boolean                | `false`   | Включает интерактивность карточки при наведении.                                                                                                             |

## Example

```tsx
import { Card, Text, Size } from "@games-alabuga/ui-kit";

<Card size={Size.Sm}>
  <Card.Header>
    <Card.HeaderText>
      <Card.Title as="h2">Проект</Card.Title>
      <Card.Subtitle>Команда разработки</Card.Subtitle>
    </Card.HeaderText>
  </Card.Header>
  <Card.Content>
    <Text>Содержимое проекта</Text>
  </Card.Content>
  <Card.Footer>
    <Text>Обновлено сегодня</Text>
  </Card.Footer>
</Card>;
```

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
