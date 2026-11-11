# Pagination

Export: `Pagination`

Docs: `/components/pagination`

Group: Navigation

Props source: docs

Also exported: `usePaginationState`

## When to use

Pagination управляет переходом между страницами списка и поддерживает компактный, расширенный и input-сценарии навигации.

## Props

| Prop                                              | Type                           | Default  | Description                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `currentPage`                                     | number                         |          | Текущая активная страница (controlled).                                                                                                                              |
| `totalPages`                                      | number                         |          | Общее число страниц.                                                                                                                                                 |
| `onPageChange`                                    | (page: number) => void         |          | Вызывается при смене страницы.                                                                                                                                       |
| `size`                                            | "xs" \| "sm" \| "md"           | `"sm"`   | Размер кнопок пагинации.                                                                                                                                             |
| `type`                                            | "fill" \| "ghost" \| "outline" | `"fill"` | Визуальный стиль кнопок.                                                                                                                                             |
| `showFirstLast / showPageNumbers / showPageInput` | boolean                        |          | Управляют отображением кнопок первой/последней страницы, списка номеров и поля быстрого перехода.                                                                    |
| `prevText / nextText`                             | string                         |          | Текстовые подписи у кнопок назад/вперед.                                                                                                                             |
| `disabled`                                        | boolean                        | `false`  | Полностью блокирует навигацию.                                                                                                                                       |
| `forwardOnly`                                     | boolean                        | `false`  | Режим «только вперёд»: скрывает кнопки назад/первой/последней, оставляет одинарную ›. Переход только через › (цифры недоступны); на последней странице › скрывается. |
| `siblingCount`                                    | number                         | `1`      | Сколько соседних страниц отображать рядом с текущей.                                                                                                                 |
| `inputDebounceDelay`                              | number                         | `500`    | Задержка (мс) перед применением значения из input-перехода.                                                                                                          |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
