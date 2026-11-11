# Carousel

Export: `Carousel`

Docs: `/components/carousel`

Group: Data Display

Props source: docs

## When to use

Карусель слайдов с индикаторами, опциональным auto-swipe и полноэкранным просмотром по клику.

## Do not use when

Полноэкранный просмотр фото — Photo. Видео — Player. Просто набор карточек без слайдера — Card.

## Related

- [photo](photo.md)
- [player](player.md)
- [card](card.md)

## Props

| Prop                | Type                       | Default        | Description                                                                                                    |
| ------------------- | -------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| `defaultValue`      | number                     | `0`            | Индекс слайда, с которого карусель открывается.                                                                |
| `orientation`       | "horizontal" \| "vertical" | `"horizontal"` | Направление трека и кнопок навигации.                                                                          |
| `width`             | number                     | `400`          | Ширина окна трека в пикселях.                                                                                  |
| `height`            | number                     | `160`          | Высота окна трека в пикселях.                                                                                  |
| `autoSwipeDuration` | number                     | `0`            | Интервал автолистания в миллисекундах. 0 выключает автосвайп. На время fullscreen останавливается.             |
| `showIndicators`    | boolean                    | `false`        | Показывает точки текущего слайда.                                                                              |
| `zoomEnabled`       | boolean                    | `true`         | Клик по слайду открывает его на весь экран. В модалке можно листать остальные слайды стрелками и кнопками.     |
| `children`          | ReactNode                  |                | Составные части: Carousel.Track, Carousel.Item, Carousel.PrevButton, Carousel.NextButton, Carousel.Indicators. |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
