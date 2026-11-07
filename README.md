# Прототип HRM

Список лидов, создание и редактирование, архив и сохранённые фильтры. Прототип использует демоданные, изменения сохраняются в браузере.

## Запуск

Требуется Node.js 24 и npm.

~~~sh
npm ci
npm run dev -- --port 4173
~~~

Откройте http://127.0.0.1:4173/. Данные браузера привязаны к этому адресу.

Для проверки используйте `npm test` и `npm run build`. При первой сборке Next.js загружает шрифты из Google Fonts. Alabuga UI Kit 0.0.324 поставляется в папке vendor.

## Разбор кода

1. `components/design-lab/leads-screen.tsx` связывает таблицу, действия и редактор фильтров.
2. `components/design-lab/lead-model.ts` применяет действия и отбирает видимые строки. `components/hrm/hrm-prototype-provider.tsx` проверяет и сохраняет изменения лидов.
3. `components/design-lab/filter-editor.tsx` редактирует пресеты. `components/design-lab/workspace-storage.ts` загружает их из браузера и поддерживает прежний формат.
