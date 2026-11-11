# AppLayout

Export: `AppLayout`

Group: Layout

Props source: types

## When to use

Каркас страницы: header, sidebar, контейнер ширины 640–1440 или fill.

## Do not use when

Только шапка — Header. Только боковая панель — Sidebar. Внутренний раздел — HeaderInside / InsideSidebar.

## Related

- [header](header.md)
- [sidebar](sidebar.md)
- [app-loader](app-loader.md)

## Props

| Prop        | Type               | Default | Description |
| ----------- | ------------------ | ------- | ----------- |
| `container` | AppLayoutContainer |         |             |
| `size`      | number             |         |             |
| `header`    | ReactNode          |         |             |
| `sidebar`   | ReactNode          |         |             |
| `children`  | ReactNode          |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
