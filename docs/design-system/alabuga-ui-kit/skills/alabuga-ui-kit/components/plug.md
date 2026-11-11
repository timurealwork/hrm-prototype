# Plug

Export: `Plug`

Docs: `/components/plug`

Group: UI Kit

Props source: docs

## When to use

Plug отображает empty state с иллюстрацией, сообщением и действием. Компонент подходит для пустых списков, отсутствующих результатов поиска и начальных состояний.

## Props

| Prop         | Type      | Default | Description                                          |
| ------------ | --------- | ------- | ---------------------------------------------------- |
| `imageItem`  | ReactNode |         | Иллюстрация или иконка над текстом состояния.        |
| `title`      | ReactNode |         | Основной заголовок пустого состояния.                |
| `subtitle`   | ReactNode |         | Дополнительное пояснение под заголовком.             |
| `actionSlot` | ReactNode |         | Кнопка или набор действий для выхода из empty state. |
| `className`  | string    |         | Позволяет расширить стили контейнера.                |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
