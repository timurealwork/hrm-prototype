# InputTag

Export: `InputTag`

Docs: `/components/input-tag`

Group: Data Entry

Props source: docs

## When to use

Пользователь вводит произвольные теги.

## Do not use when

Выбор из готового списка — MultiSelect / MultiTag.

## Related

- [multi-tag](multi-tag.md)
- [multi-select](multi-select.md)

## Props

| Prop                                    | Type                                 | Default | Description                                                                                       |
| --------------------------------------- | ------------------------------------ | ------- | ------------------------------------------------------------------------------------------------- |
| `value / defaultValue`                  | string[]                             |         | Список текущих тегов. Компонент поддерживает как контролируемый, так и неконтролируемый сценарий. |
| `onChange`                              | (tags: string[]) => void             |         | Вызывается после добавления, удаления или полной очистки тегов.                                   |
| `onCreateTag`                           | (rawValue: string) => string \| null |         | Позволяет нормализовать значение перед добавлением или отклонить невалидный тег.                  |
| `onClear`                               | () => void                           |         | Срабатывает при очистке набора тегов через встроенное действие компонента.                        |
| `size / disabled`                       | "xs" \| "sm" \| "md" \| boolean      |         | Определяют размер контейнера с тегами и возможность взаимодействия с полем.                       |
| `label / hint / required / placeholder` | field props                          |         | Управляют подписью, подсказкой и состоянием обязательного поля.                                   |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
