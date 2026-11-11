# Photo

Export: `Photo`

Docs: `/components/photo`

Group: Data Display

Props source: docs

## When to use

Полноэкранный просмотр фото: листание, счётчик, поворот, скачивание, изменение и удаление.

## Do not use when

Карусель на странице — Carousel. Видео — Player.

## Related

- [carousel](carousel.md)
- [player](player.md)
- [modal](modal.md)

## Props

| Prop                  | Type                                                                                                  | Default | Description                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `open`                | boolean                                                                                               |         | Управляет видимостью полноэкранного просмотра.                                                                                  |
| `onOpenChange`        | (open: boolean) => void                                                                               |         | Вызывается при закрытии просмотра.                                                                                              |
| `items`               | PhotoItem[]                                                                                           |         | Список фото. У элемента есть src и необязательный alt.                                                                          |
| `index`               | number                                                                                                |         | Индекс текущего фото. Без пропа компонент хранит индекс сам.                                                                    |
| `defaultIndex`        | number                                                                                                | `0`     | Стартовый индекс, если index не передан.                                                                                        |
| `onIndexChange`       | (index: number) => void                                                                               |         | Вызывается при смене текущего фото.                                                                                             |
| `onDownload`          | (item: PhotoItem, index: number) => void                                                              |         | Скачивание текущего фото. Без колбэка кнопка и пункт меню скрыты.                                                               |
| `onEdit`              | (item: PhotoItem, index: number) => void                                                              |         | Редактирование текущего фото. Без колбэка действие скрыто.                                                                      |
| `onDelete`            | (item: PhotoItem, index: number) => void                                                              |         | Удаление текущего фото. Список обновляет родитель. Без колбэка действие скрыто.                                                 |
| `onRotate`            | (item: PhotoItem, index: number, delta: 90 \| -90) => void \| PhotoItem \| Promise<void \| PhotoItem> |         | Поворот на 90°. Верните новую картинку, не меняя items: большой кадр и скачивание возьмут её, нижние превью останутся прежними. |
| `closeOnOverlayClick` | boolean                                                                                               | `true`  | Закрывает просмотр по клику на тёмный фон.                                                                                      |
| `closeOnEscape`       | boolean                                                                                               | `true`  | Закрывает просмотр по клавише Escape.                                                                                           |

Import from `@games-alabuga/ui-kit`. Do not import from `"kit"`.
