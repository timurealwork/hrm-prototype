import type { Direction } from "./directions.model";

// Illustrative content, not a required taxonomy for consumer applications.
export const demoDirections: Direction[] = [
  {
    id: "design-ai",
    title: "UX/UI-дизайнер. Расширенный + ИИ",
    description:
      "Сможете проектировать цифровые продукты от исследования пользователей до готового интерфейса и работать в удобном формате — на фрилансе или удалённо в найме.",
    category: "ux-ui",
    detail: {
      title: "Практика на реальном проекте",
      description:
        "Исследование, прототип и проверка интерфейса с пользователями.",
    },
  },
  {
    id: "design-basics",
    title: "Основы UX/UI-дизайна",
    description:
      "Освойте визуальную иерархию, композицию и создание прототипов.",
    category: "ux-ui",
  },
  {
    id: "design-systems",
    title: "Дизайн-системы",
    description:
      "Создавайте компоненты и единые правила для продуктовой команды.",
    category: "ux-ui",
    detail: {
      title: "Библиотека компонентов",
      description:
        "Токены, состояния компонентов и документация для разработчиков.",
    },
  },
  {
    id: "research",
    title: "Исследования пользователей",
    description: "Проводите интервью и проверяйте продуктовые гипотезы.",
    category: "ux-ui",
  },
  {
    id: "frontend-react",
    title: "Frontend-разработчик",
    description:
      "Собирайте приложения на React и TypeScript из готовых компонентов.",
    category: "frontend",
    detail: {
      title: "Командный проект",
      description: "Маршрутизация, формы и интеграция с API.",
    },
  },
  {
    id: "backend-api",
    title: "Backend-разработчик",
    description: "Проектируйте API, базы данных и серверную логику приложений.",
    category: "backend",
  },
];
