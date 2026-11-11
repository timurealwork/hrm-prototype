# Banner

Export: `Banner`

Docs: `/components/banner`

Group: UI Kit

Props source: docs

Also exported: `BannerSize`

## When to use

Постоянная плашка/промо/статус на странице.

## Do not use when

Временный тост — Alert / alertController.

## Related

- [alert](alert.md)

## Props

| Prop        | Type                                                                                                                                | Default   | Description                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------ |
| `children`  | ReactNode                                                                                                                           |           | Содержимое banner: текст, ссылка или небольшой action block. |
| `size`      | "xs" \| "sm"                                                                                                                        | `"xs"`    | Высота и внутренние отступы banner.                          |
| `color`     | "brand" \| "action" \| "danger" \| "positive" \| "warning" \| "info" \| "inverse" \| "contrastDark" \| "contrastLight" \| "generic" | `"brand"` | Цветовая схема информационной полосы.                        |
| `className` | string                                                                                                                              |           | Позволяет расширить стили контейнера.                        |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
