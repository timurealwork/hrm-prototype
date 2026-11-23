// Стабильные идентификаторы программ без зависимости от клиентского UI.
export type HrmProgram = { id: string; title: string; demo?: boolean };

export const HRM_PROGRAMS: HrmProgram[] = [
  // id первых четырёх — те, на которые ссылаются моки разделов.
  { id: 'p-stroy', title: 'СТА' },
  { id: 'p-b', title: 'ПП' },
  { id: 'p-v', title: 'Патриоты' },
  { id: 'p-g', title: 'Соколы' },
  { id: 'p-politeh', title: 'Политех' },
  { id: 'p-100-liderov', title: '100 лидеров' },
  { id: 'p-nastavnik', title: 'Я наставник' },
  { id: 'p-alabuga', title: 'Алабуга Старт' },
  { id: 'p-profnabor', title: 'Профнабор' },
  { id: 'demo-mass-recruiting', title: 'Демо: массовый подбор', demo: true },
  { id: 'demo-office-recruiting', title: 'Демо: офисный найм', demo: true },
  { id: 'demo-intern-recruiting', title: 'Демо: стажировка', demo: true },
];

export const DEFAULT_PROGRAM_ID = 'p-stroy';
