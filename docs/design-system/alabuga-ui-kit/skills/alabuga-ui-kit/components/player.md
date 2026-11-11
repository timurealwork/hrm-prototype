# Player

Export: `Player`

Group: Data Display

Props source: types

## When to use

Видеоплеер (src обязателен) на базе kit-обёртки Vidstack.

## Do not use when

Галерея картинок — Carousel. Аудио/файл без видео — Download.

## Related

- [carousel](carousel.md)
- [download](download.md)

## Props

| Prop            | Type                | Default | Description |
| --------------- | ------------------- | ------- | ----------- |
| `src`           | string              |         |             |
| `videoType`     | string              |         |             |
| `className`     | string              |         |             |
| `titleVariant`  | TextVariant         |         |             |
| `labelVariant`  | TextVariant         |         |             |
| `labelPosition` | PlayerLabelPosition |         |             |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
