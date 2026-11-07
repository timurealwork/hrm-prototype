// Стабильные идентификаторы программ без зависимости от клиентского UI.
export type HrmProgram = { id: string; title: string };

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
];

export const DEFAULT_PROGRAM_ID = 'p-stroy';
