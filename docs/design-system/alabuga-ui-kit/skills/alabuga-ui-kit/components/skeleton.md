# Skeleton

Export: `Skeleton`

Docs: `/components/skeleton`

Group: UI Kit

Props source: docs

## When to use

Skeleton используется для отображения загрузки в standalone-режиме или как wrapper для существующего контента.

## Props

| Prop        | Type      | Default | Description                             |
| ----------- | --------- | ------- | --------------------------------------- |
| `loading`   | boolean   | `true`  | Показывает shimmer-слой поверх children |
| `children`  | ReactNode |         | Контент для wrapper-режима              |
| `className` | string    |         | Дополнительные стили контейнера         |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
