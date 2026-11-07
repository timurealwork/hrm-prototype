// Данные прототипа «Выбор процессов 1С»: обезличенные, но узнаваемые (Стройтрест, шаблоны карточки программы).
// Список процессов и их обязательных полей «приходит из 1С» (допущение Define): в HRM он не правится.

export const PROGRAM_TITLE = 'СТА';

export const base = '/proto/kartochka-kandidata/vybor-protsessov-1s/hr';
export const kkListHref = '/proto/kartochka-kandidata/crud-kartochki-kandidata/hr';
export const templateHref = (id: string) => `/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/shablon?id=${id}`;
export const processHref = (id: string, template?: string) =>
  `${base}/protsess?id=${id}${template ? `&template=${template}` : ''}`;

// --- Поля ---------------------------------------------------------------------------

export type FieldType = 'Текст' | 'Дата' | 'Файл' | 'Список';
export const FIELD_TYPES: FieldType[] = ['Текст', 'Дата', 'Файл', 'Список'];

/** Библиотека 1С (срез): тип поля и куда оно встаёт в шаблоне, если его добавляют из процесса. */
const LIBRARY: Record<string, { type: FieldType; place: string }> = {
  'ФИО': { type: 'Текст', place: 'Резюме › Личные данные' },
  'Дата рождения': { type: 'Дата', place: 'Резюме › Личные данные' },
  'Телефон': { type: 'Текст', place: 'Резюме › Личные данные' },
  'Эл. почта': { type: 'Текст', place: 'Резюме › Личные данные' },
  'Гражданство': { type: 'Список', place: 'Резюме › Личные данные' },
  'Паспорт: серия и номер': { type: 'Текст', place: 'Документы › Паспорт' },
  'Паспорт: скан': { type: 'Файл', place: 'Документы › Паспорт' },
  'Адрес регистрации': { type: 'Текст', place: 'Документы › Паспорт' },
  'Миграционная карта: скан': { type: 'Файл', place: 'Документы › Паспорт' },
  'СНИЛС': { type: 'Текст', place: 'Документы › Номера' },
  'ИНН': { type: 'Текст', place: 'Документы › Номера' },
  'Банковские реквизиты': { type: 'Текст', place: 'Документы › Номера' },
  'Медсправка': { type: 'Файл', place: 'Документы › Медицина' },
  'Флюорография': { type: 'Файл', place: 'Документы › Медицина' },
  'Допуски и удостоверения': { type: 'Файл', place: 'Резюме › Опыт и образование' },
  'Допуск к объекту': { type: 'Список', place: 'Проверка › Служебное' },
  'Размер одежды': { type: 'Список', place: 'Экипировка › Размеры' },
  'Размер обуви': { type: 'Список', place: 'Экипировка › Размеры' },
};

export const fieldType = (label: string): FieldType => LIBRARY[label]?.type ?? 'Текст';
export const defaultPlace = (label: string): string => LIBRARY[label]?.place ?? 'Основное';

// --- Процессы из 1С -------------------------------------------------------------------

export type Process = {
  id: string;
  title: string;
  /** Отдел-владелец процесса в 1С. */
  dept: string;
  description: string;
  /** Метки обязательных полей — как в библиотеке 1С. */
  required: string[];
};

export const DEPTS = ['Кадры', 'Служба безопасности', 'Охрана труда', 'Бухгалтерия', 'Склад'];

export const PROCESSES: Process[] = [
  {
    id: 'priem', title: 'Приём на работу', dept: 'Кадры',
    description: 'Кадровый приказ и личное дело в 1С: оформление кандидата в штат.',
    required: ['ФИО', 'Дата рождения', 'Паспорт: серия и номер', 'Паспорт: скан', 'Адрес регистрации', 'СНИЛС', 'ИНН'],
  },
  {
    id: 'sb', title: 'Проверка СБ', dept: 'Служба безопасности',
    description: 'Проверка кандидата службой безопасности перед выходом на объект.',
    required: ['ФИО', 'Дата рождения', 'Гражданство', 'Паспорт: серия и номер', 'Паспорт: скан', 'Адрес регистрации'],
  },
  {
    id: 'med', title: 'Медосмотр', dept: 'Охрана труда',
    description: 'Направление на предварительный медосмотр и учёт заключения.',
    required: ['ФИО', 'Дата рождения', 'Медсправка', 'Флюорография'],
  },
  {
    id: 'dopusk', title: 'Допуск на объект', dept: 'Охрана труда',
    description: 'Пропуск и допуск к работам на строительной площадке.',
    required: ['ФИО', 'Паспорт: скан', 'Допуски и удостоверения', 'Допуск к объекту'],
  },
  {
    id: 'migr', title: 'Миграционный учёт', dept: 'Кадры',
    description: 'Постановка на миграционный учёт иностранных работников.',
    required: ['ФИО', 'Дата рождения', 'Гражданство', 'Паспорт: серия и номер', 'Адрес регистрации', 'Миграционная карта: скан'],
  },
  {
    id: 'zarplata', title: 'Расчёт зарплаты', dept: 'Бухгалтерия',
    description: 'Заведение сотрудника в расчёт заработной платы.',
    required: ['ФИО', 'Дата рождения', 'СНИЛС', 'ИНН'],
  },
  {
    id: 'spec', title: 'Выдача спецодежды', dept: 'Склад',
    description: 'Подбор и выдача спецодежды и обуви по размерам.',
    required: ['ФИО', 'Размер одежды', 'Размер обуви'],
  },
];

export const processById = (id: string | null | undefined) => PROCESSES.find(p => p.id === id);

// --- Шаблоны карточки программы -------------------------------------------------------

export type TemplateField = { label: string; place: string };

export type TemplateState = {
  id: string;
  title: string;
  active?: boolean;
  fields: TemplateField[];
  /** Подключённые процессы (id). */
  connected: string[];
  /** Процессы, отключённые из-за убранного поля: id процесса → метка поля. */
  warned: Record<string, string>;
};

const place = (p: string, ...labels: string[]): TemplateField[] => labels.map(label => ({ label, place: p }));

const PERSONAL = place('Резюме › Личные данные', 'ФИО', 'Дата рождения', 'Телефон', 'Эл. почта', 'Гражданство');
const EXPERIENCE = place('Резюме › Опыт и образование', 'Образование', 'Опыт работы');
const PASSPORT = place('Документы › Паспорт', 'Паспорт: серия и номер', 'Паспорт: скан', 'Адрес регистрации');
const NUMBERS = place('Документы › Номера', 'СНИЛС', 'ИНН');
const HR_CHECK = place('Проверка › Служебное', 'Проверка СБ', 'Оценка собеседования', 'Комментарий HR');

export const seedTemplates: TemplateState[] = [
  {
    id: 'kk-1', title: 'Основная', active: true,
    fields: [...PERSONAL, ...EXPERIENCE, ...PASSPORT, ...NUMBERS, ...place('Документы › Медицина', 'Медсправка'), ...HR_CHECK],
    connected: ['sb', 'priem'],
    warned: {},
  },
  {
    id: 'kk-2', title: 'Вахта',
    fields: [
      ...PERSONAL, ...place('Резюме › Личные данные', 'Готовность к вахте'),
      ...EXPERIENCE, ...place('Резюме › Опыт и образование', 'Допуски и удостоверения'),
      ...PASSPORT, ...NUMBERS,
      ...place('Документы › Медицина', 'Медсправка', 'Флюорография'),
      ...place('Экипировка › Размеры', 'Размер одежды', 'Размер обуви'),
      ...HR_CHECK, ...place('Проверка › Служебное', 'Допуск к объекту'),
    ],
    connected: ['sb', 'med'],
    // Миграционную карту убрали из шаблона — процесс отключился с предупреждением (вариант Б).
    warned: { migr: 'Миграционная карта: скан' },
  },
  {
    id: 'kk-3', title: 'Стажировка',
    fields: [
      ...place('Резюме › Личные данные', 'ФИО', 'Телефон', 'Эл. почта'),
      ...place('Резюме › Учёба', 'Учебное заведение', 'Курс', 'Специальность'),
      ...place('Документы › Паспорт', 'Паспорт: серия и номер'),
      ...NUMBERS,
    ],
    connected: [],
    warned: {},
  },
  {
    id: 'kk-4', title: 'Офис',
    fields: [
      ...PERSONAL, ...EXPERIENCE, ...place('Резюме › Опыт и образование', 'Портфолио'),
      ...PASSPORT, ...NUMBERS, ...place('Документы › Образование', 'Диплом: скан'), ...HR_CHECK,
    ],
    connected: ['priem'],
    warned: {},
  },
  { id: 'kk-5', title: 'Водители — черновик', fields: [], connected: [], warned: {} },
];

export const defaultTemplateId = 'kk-1';

// --- Данные по программам -------------------------------------------------------------
// variant — номер пространства (0 — первое). У каждой программы свой набор процессов 1С и свои шаблоны карточки.

/** Процессы 1С, которые есть у программы. */
export const processesFor = (variant: number): Process[] =>
  variant === 0 ? PROCESSES : PROCESSES.filter((_, i) => (i + variant) % 3 !== 0);

/** Шаблоны программы: чем дальше пространство, тем короче набор; подключения — только к её процессам. */
export function seedTemplatesFor(variant: number): TemplateState[] {
  if (variant === 0) return seedTemplates;
  const ids = processesFor(variant).map(p => p.id);
  return structuredClone(seedTemplates.slice(0, variant % 2 ? 3 : 4)).map(t => ({
    ...t,
    connected: t.connected.filter(id => ids.includes(id)),
    warned: Object.fromEntries(Object.entries(t.warned).filter(([id]) => ids.includes(id))),
  }));
}

// --- Статус процесса в шаблоне --------------------------------------------------------

export type ProcStatus = 'connected' | 'ready' | 'missing' | 'warned';

export const STATUS_LABEL: Record<ProcStatus, string> = {
  connected: 'Подключён',
  ready: 'Можно подключить',
  missing: 'Не хватает полей',
  warned: 'Отключён',
};
export const STATUS_ORDER: ProcStatus[] = ['warned', 'missing', 'ready', 'connected'];

export const missingOf = (p: Process, t: TemplateState): string[] =>
  p.required.filter(label => !t.fields.some(f => f.label === label));

export function statusOf(p: Process, t: TemplateState): ProcStatus {
  if (t.connected.includes(p.id)) return 'connected';
  if (t.warned[p.id]) return 'warned';
  return missingOf(p, t).length === 0 ? 'ready' : 'missing';
}

// --- Формат ----------------------------------------------------------------------------

/** 1 поле, 2 поля, 5 полей. */
export function plural(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}
export const fieldsWord = (n: number) => plural(n, 'поле', 'поля', 'полей');
export const processesWord = (n: number) => plural(n, 'процесс', 'процесса', 'процессов');

/** Время последнего обмена с 1С (мок). */
export const SYNC_AGO = '2 часа назад';
