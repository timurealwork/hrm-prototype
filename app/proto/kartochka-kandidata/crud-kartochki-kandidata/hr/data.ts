// Обезличенные данные прототипа «Карточки кандидата» (вариации КК внутри программы), роль HR.

import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS, type HrmProgram } from '../../../../../lib/hrm/programs.ts';

export const base = '/proto/kartochka-kandidata/crud-kartochki-kandidata/hr';
export const libraryHref = '/proto/kartochka-kandidata/biblioteka-poley/hr';

export const programs: HrmProgram[] = HRM_PROGRAMS;

export const defaultProgramId = DEFAULT_PROGRAM_ID;

/** Чат Chat2Desk, встроенный в карточку кандидата и в её предпросмотр (минифицированный вид диалога). */
export const CHAT_URL = 'https://web-alabuga.chat2desk.com/chat/all?dialogID=undefined&minifiedView=3';

/** Подписи полей-файлов (для InputFiles и полной ширины в одноколоночном виде). */
export const FILE_LABEL = /скан|справк|флюорограф|портфолио|удостоверени|фото|резюме/i;
export type FieldSide = 'left' | 'right';
/** Колонка поля в группе. По умолчанию слева — второй ряд появляется, когда поле перетащили направо. */
export const sideOf = (f: { side?: FieldSide }): FieldSide => f.side ?? 'left';

/** Поле карточки — из библиотеки 1С. `visible` — кандидат заполняет поле; выключено — поле заблокировано: кандидат его видит, но не заполняет. `hr` — поле HR (проверка СБ, оценки), кандидату не видно никогда. */
export type CardField = {
  fieldId?: string;
  label: string;
  visible: boolean;
  required: boolean;
  hr?: boolean;
  /** id поля в библиотеке прототипа, если добавлено оттуда. */
  libraryId?: string;
  /** Колонка группы: слева или справа. Не задано — слева; направо ставят перетаскиванием. */
  side?: FieldSide;
  /** Высота зоны файла (px) в режиме hug. Меняют ручкой снизу у InputFiles. */
  fileHeight?: number;
  /** Зона файла: hug — фиксированная высота, fill — растянуть по колонке. Двойной клик по ручке. */
  fileFill?: boolean;
  /** Убрано из шаблона; при hasData ответы кандидатов не удаляются. */
  removed?: boolean;
  /** В прототипе — у кого-то уже есть значение (скрытие вместо удаления). */
  hasData?: boolean;
};
export type CardGroup = {
  title: string;
  fields: CardField[];
  /** Группа целиком не показывается кандидату. Флаги полей внутри не меняются. */
  hidden?: boolean;
};
/** Расположение блоков (групп) раздела: рядом — в две колонки на широком экране, друг под другом — в одну. */
export type TabLayout = 'row' | 'column';
export type CardTab = { title: string; groups: CardGroup[]; layout?: TabLayout };
/** Поле, у которого удалили вкладку или группу: лежит в «Скрытых полях», данные кандидатов сохранены. */
export type DetachedField = { field: CardField; tab: string; group: string };

export type Card = {
  id: string;
  programId: string;
  title: string;
  version: number;
  /** ISO-дата последнего изменения. */
  updatedAt: string;
  /** Кто изменил — обезличенно, по роли. */
  updatedBy: string;
  copiedFrom?: { program: string; card: string };
  /** Активная карточка программы — её получают новые кандидаты. В программе активна одна. */
  active?: boolean;
  tabs: CardTab[];
  /** Поля из удалённых вкладок и групп — возвращаются кнопкой «Вернуть» в окне «Скрытые поля». */
  detached?: DetachedField[];
};

export type CardStats = { tabs: number; groups: number; fields: number; visible: number; required: number; files: number };

/** Поля с типом «файл» в библиотеке 1С (пример): сканы, справки, портфолио. */
const FILE_FIELDS = new Set(['Паспорт: скан', 'Диплом: скан', 'Медсправка', 'Флюорография', 'Портфолио', 'Допуски и удостоверения']);

export function activeFields(card: Card): CardField[] {
  return card.tabs.flatMap(t => t.groups.flatMap(g => g.fields.filter(f => !f.removed)));
}

export function hiddenFields(card: Card): CardField[] {
  return [
    ...card.tabs.flatMap(t => t.groups.flatMap(g => g.fields.filter(f => f.removed))),
    ...(card.detached ?? []).map(d => d.field),
  ];
}

export function stats(card: Card): CardStats {
  const fields = activeFields(card);
  return {
    tabs: card.tabs.length,
    groups: card.tabs.reduce((n, t) => n + t.groups.length, 0),
    fields: fields.length,
    visible: fields.filter(f => f.visible && !f.hr).length,
    required: fields.filter(f => f.required).length,
    files: fields.filter(f => FILE_FIELDS.has(f.label)).length,
  };
}

// --- Сборка обезличенных карточек -------------------------------------------------

/** Метки полей, у которых в прототипе уже «есть данные» кандидатов. */
const withCandidateData = new Set([
  'ФИО', 'Дата рождения', 'Телефон', 'Эл. почта', 'Гражданство',
  'Паспорт: серия и номер', 'Паспорт: скан', 'СНИЛС', 'ИНН', 'Медсправка',
  'Образование', 'Опыт работы', 'Проверка СБ', 'Комментарий HR',
]);

/** v — кандидат заполняет (без v — заблокировано), r — обязательное, h — поле HR, d — есть данные кандидатов. */
const f = (label: string, flags = ''): CardField => ({
  label,
  visible: flags.includes('v'),
  required: flags.includes('r'),
  hr: flags.includes('h') || undefined,
  hasData: flags.includes('d') || withCandidateData.has(label) || undefined,
});
const g = (title: string, ...fields: CardField[]): CardGroup => ({ title, fields });
const t = (title: string, ...groups: CardGroup[]): CardTab => ({ title, groups });

const personal = (extra: CardField[] = []) => g('Личные данные',
  f('ФИО', 'vr'), f('Дата рождения', 'vr'), f('Пол', 'v'), f('Место рождения', 'v'), f('Семейное положение', 'v'),
  f('Гражданство', 'vr'), f('Фото', 'vr'), ...extra);
const contacts = () => g('Контакты',
  f('Телефон', 'vr'), f('Эл. почта', 'v'), f('Telegram', 'v'), f('Адрес проживания', 'vr'), f('Контактное лицо', 'v'));
const experience = (extra: CardField[] = []) => g('Опыт и образование',
  f('Образование', 'vr'), f('Специальность', 'v'), f('Диплом: скан', 'v'), f('Опыт работы', 'v'), f('Последнее место работы', 'v'), ...extra);
const preferences = () => g('Пожелания',
  f('Желаемая должность', 'vr'), f('Ожидания по зарплате', 'v'), f('Готовность к переезду', 'v'), f('Водительские права', 'v'));
const passport = () => g('Паспорт',
  f('Паспорт: серия и номер', 'vr'), f('Кем выдан', 'v'), f('Дата выдачи', 'v'), f('Код подразделения', 'v'),
  f('Паспорт: скан', 'vr'), f('Адрес регистрации', 'v'));
const numbers = () => g('Номера', f('СНИЛС', 'vr'), f('ИНН', 'v'), f('СНИЛС: скан', 'v'), f('Банковские реквизиты', 'v'));
const military = () => g('Воинский учёт', f('Отношение к воинской обязанности', 'v'), f('Военный билет: скан', 'v'));
const hrCheck = (extra: CardField[] = []) => t('Проверка',
  g('Служебное', f('Проверка СБ', 'rh'), f('Оценка собеседования', 'h'), f('Комментарий HR', 'h'), ...extra));

export const seedCards: Card[] = [
  {
    id: 'kk-1', active: true, programId: 'p-stroy', title: 'Основная', version: 4,
    updatedAt: '2026-10-13', updatedBy: 'Иванова А. О.',
    tabs: [
      t('Резюме', personal(), contacts(), experience(), preferences()),
      t('Документы', passport(), numbers(), military(), g('Медицина', f('Медсправка', 'v'), f('Флюорография', 'v'))),
      t('Дополнительно',
        g('О себе', f('Откуда узнали о программе', 'v'), f('Комментарий кандидата', 'v')),
        g('Согласия', f('Согласие на обработку данных', 'vr'), f('Согласие на проверку СБ', 'vr'))),
      hrCheck(),
    ],
  },
  {
    id: 'kk-2', programId: 'p-stroy', title: 'Вахта', version: 2,
    updatedAt: '2026-10-09', updatedBy: 'Сидорова М. К.',
    copiedFrom: { program: 'ПП', card: 'Вахтовая' },
    tabs: [
      t('Резюме', personal([f('Готовность к вахте', 'vr')]), experience([f('Допуски и удостоверения', 'vr')])),
      t('Документы', passport(), numbers(), g('Медицина', f('Медсправка', 'vr'), f('Флюорография', 'vr'))),
      t('Экипировка', g('Размеры', f('Размер одежды', 'v'), f('Размер обуви', 'v'))),
      hrCheck([f('Допуск к объекту', 'h')]),
    ],
  },
  {
    id: 'kk-3', programId: 'p-stroy', title: 'Стажировка', version: 1,
    updatedAt: '2026-09-28', updatedBy: 'Петров И. С.',
    tabs: [
      t('Резюме',
        g('Личные данные', f('ФИО', 'vr'), f('Телефон', 'vr'), f('Эл. почта', 'vr')),
        g('Учёба', f('Учебное заведение', 'vr'), f('Курс', 'v'), f('Специальность', 'v'))),
      t('Документы', g('Паспорт', f('Паспорт: серия и номер', 'vr')), numbers()),
    ],
  },
  {
    id: 'kk-4', programId: 'p-stroy', title: 'Офис', version: 3,
    updatedAt: '2026-08-21', updatedBy: 'Иванова А. О.',
    copiedFrom: { program: 'Патриоты', card: 'Основная В' },
    tabs: [
      t('Резюме', personal(), experience([f('Портфолио', 'v')])),
      t('Документы', passport(), numbers(), g('Образование', f('Диплом: скан', 'v'))),
      hrCheck(),
    ],
  },
  {
    id: 'kk-5', programId: 'p-stroy', title: 'Водители — черновик', version: 1,
    updatedAt: '2026-10-14', updatedBy: 'Сидорова М. К.',
    tabs: [t('Резюме')],
  },
  {
    id: 'kk-6', active: true, programId: 'p-b', title: 'Вахтовая', version: 5,
    updatedAt: '2026-10-02', updatedBy: 'Иванова А. О.',
    tabs: [
      t('Резюме', personal([f('Готовность к вахте', 'vr')]), experience([f('Допуски и удостоверения', 'vr')])),
      t('Документы', passport(), numbers(), g('Медицина', f('Медсправка', 'vr'), f('Флюорография', 'vr'))),
      t('Экипировка', g('Размеры', f('Размер одежды', 'v'), f('Размер обуви', 'v'))),
      hrCheck([f('Допуск к объекту', 'h')]),
    ],
  },
  {
    id: 'kk-7', programId: 'p-b', title: 'Основная Б', version: 2,
    updatedAt: '2026-09-15', updatedBy: 'Петров И. С.',
    tabs: [t('Резюме', personal(), experience()), t('Документы', passport(), numbers()), hrCheck()],
  },
  {
    id: 'kk-8', active: true, programId: 'p-v', title: 'Основная В', version: 3,
    updatedAt: '2026-09-30', updatedBy: 'Иванова А. О.',
    tabs: [
      t('Резюме', personal(), experience([f('Портфолио', 'v')])),
      t('Документы', passport(), numbers(), g('Образование', f('Диплом: скан', 'v'))),
      hrCheck(),
    ],
  },
  {
    id: 'kk-9', programId: 'p-v', title: 'Сезонная', version: 1,
    updatedAt: '2026-07-11', updatedBy: 'Козлов Д. А.',
    tabs: [
      t('Резюме', g('Личные данные', f('ФИО', 'vr'), f('Телефон', 'vr'), f('Гражданство', 'vr'))),
      t('Документы', g('Паспорт', f('Паспорт: серия и номер', 'vr'), f('Паспорт: скан', 'vr')), g('Медицина', f('Медсправка', 'vr'))),
    ],
  },
];

// --- Сравнение двух карточек ------------------------------------------------------

type Located = CardField & { tab: string; group: string };

/** Ключ поля для compare: libraryId / fieldId, иначе путь вкладка›группа›подпись — label один не хватает. */
function fieldKey(fld: CardField, tab: string, group: string): string {
  return fld.libraryId ?? fld.fieldId ?? `${tab}\u0000${group}\u0000${fld.label}`;
}

function locate(card: Card): Map<string, Located> {
  const m = new Map<string, Located>();
  for (const tab of card.tabs) for (const grp of tab.groups) for (const fld of grp.fields) {
    m.set(fieldKey(fld, tab.title, grp.title), { ...fld, tab: tab.title, group: grp.title });
  }
  return m;
}

export type FieldDiff = { label: string; a: string; b: string };

export type CardDiff = {
  onlyA: Located[];
  onlyB: Located[];
  changed: FieldDiff[];
  same: number;
};

const describe = (x: Located) => [
  `${x.tab} › ${x.group}`,
  x.hr ? 'поле HR' : x.visible ? 'кандидат заполняет' : 'заблокировано',
  x.required ? 'обязательное' : null,
].filter(Boolean).join(' · ');

export function diffCards(a: Card, b: Card): CardDiff {
  const la = locate(a);
  const lb = locate(b);
  const onlyA = [...la.entries()].filter(([key]) => !lb.has(key)).map(([, x]) => x);
  const onlyB = [...lb.entries()].filter(([key]) => !la.has(key)).map(([, x]) => x);
  const changed: FieldDiff[] = [];
  let same = 0;
  for (const [key, x] of la) {
    const y = lb.get(key);
    if (!y) continue;
    const dx = describe(x);
    const dy = describe(y);
    if (dx === dy) same += 1;
    else changed.push({ label: x.label, a: dx, b: dy });
  }
  return { onlyA, onlyB, changed, same };
}

// --- Формат ---------------------------------------------------------------------------

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

/** `withYear` — всегда с годом (таблица карточек, ПМ 15.10). */
export function formatDate(iso: string, withYear = false): string {
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  const sameYear = y === now.getFullYear();
  return `${d} ${MONTHS[m - 1]}${sameYear && !withYear ? '' : ` ${y}`}`;
}

/** 1 поле, 2 поля, 5 полей. */
export function plural(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
}

// --- Техническое состояние карточки (ПМ 15.10) ----------------------------------------
// Поля приходят из 1С: если там поле удалили или сменили его тип, карточка, где оно стоит, ломается.

export type CardIssue = { field: string; problem: string };

/** Конфликты карточек с библиотекой полей 1С — обезличенный пример. */
const ISSUES: Record<string, CardIssue[]> = {
  'kk-2': [
    { field: 'СНИЛС', problem: 'Поле удалено в 1С' },
    { field: 'Медицинская книжка', problem: 'В 1С сменился тип поля: было «файл», стало «дата»' },
  ],
};

/** Пример для показа красного состояния у активной карточки: `?state=conflicts`. */
const DEMO_ACTIVE_ISSUES: CardIssue[] = [
  { field: 'Паспорт: серия и номер', problem: 'Поле удалено в 1С' },
  { field: 'Гражданство', problem: 'В 1С сменился список значений' },
  { field: 'ИНН', problem: 'Поле переименовано в 1С: «ИНН физлица»' },
];

export function issuesOf(card: Card, demo = false): CardIssue[] {
  if (demo && card.active) return DEMO_ACTIVE_ISSUES;
  return ISSUES[card.id] ?? [];
}

// --- Синхронизация с 1С (ПМ 15.10) ------------------------------------------------------
// Поля совпадают с 1С, но данные лидов могут не дойти: 1С вернула ошибку или не ответила.

export type SyncError = { lead: string; problem: string; at: string };

/** Ошибки отправки данных в 1С за последние сутки — обезличенный пример (`?state=synced` — без ошибок). */
export const SYNC_ERRORS: SyncError[] = [
  { lead: 'Лид № 1042', problem: '1С отклонила: неверный формат СНИЛС', at: '15 окт, 09:12' },
  { lead: 'Лид № 1047', problem: '1С отклонила: не заполнено обязательное поле «Гражданство»', at: '15 окт, 08:40' },
  { lead: 'Лид № 1051', problem: 'Данные не дошли: 1С не ответила после 3 попыток', at: '14 окт, 18:05' },
];

/** Отправок данных в 1С за сутки — для кольца «Синхронизация с 1С» (пример). */
export const SYNC_SENT = 48;

// --- Заполнение кандидатами (мок StatsDs) ---------------------------------------
/** Среднее время заполнения карточки кандидатом, минуты (за 30 дней). */
export const FILL_AVG_MINUTES = 18;
/** Средний процент заполнения полей кандидатами (за 30 дней). */
export const FILL_AVG_PERCENT = 75;
/** Автор последнего изменения — формат «Фамилия И. О.» (мок для tooltip шаблона). */
export const UPDATED_BY_FULL = 'Иванова А. О.';
