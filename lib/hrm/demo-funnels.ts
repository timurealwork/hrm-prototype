import { educationKinds } from '../../app/proto/lidy/crud-lidov/employment.ts';
import type { Card } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
import { idForKey } from './field-registry.ts';
import type { FieldDefinition, FieldType, FunnelConfig, HrmState } from './model.ts';

type DefinitionOptions = Partial<Pick<FieldDefinition, 'options' | 'multiple' | 'settings' | 'mask'>>;
type DemoField = readonly [key: string, label: string, type: FieldType, options?: DefinitionOptions];

const blocks: { title: string; scope: FieldDefinition['scope']; fields: DemoField[] }[] = [
  { title: 'Личные данные', scope: 'candidate', fields: [
    ['name', 'ФИО', 'text'], ['birthDate', 'Дата рождения', 'date'],
    ['candidateGender', 'Пол', 'choice', { options: ['Женский', 'Мужской'] }],
    ['city', 'Город проживания', 'text'],
  ] },
  { title: 'Контакты', scope: 'candidate', fields: [
    ['phone', 'Телефон', 'masked'], ['email', 'Электронная почта', 'text'],
    ['contactPhone', 'Дополнительный телефон', 'phone'], ['contactEmail', 'Резервная электронная почта', 'email'],
    ['profileUrl', 'Профиль кандидата', 'url'], ['contactTime', 'Удобное время для связи', 'time'],
  ] },
  { title: 'Паспорт', scope: 'candidate', fields: [
    ['passportSeries', 'Серия паспорта', 'masked', { mask: 'XX XX' }],
    ['passportNumber', 'Номер паспорта', 'masked', { mask: 'XXXXXX' }],
    ['passportDate', 'Дата выдачи', 'date'], ['passportIssuer', 'Кем выдан', 'text'],
    ['passportCode', 'Код подразделения', 'masked', { mask: 'XXX-XXX' }],
    ['registrationAddress', 'Адрес регистрации', 'address'], ['passportScan', 'Скан паспорта', 'file'],
  ] },
  { title: 'Образование и опыт', scope: 'candidate', fields: [
    ['education', 'Документы об образовании', 'repeat', { options: educationKinds }],
    ['experienceYears', 'Опыт работы, лет', 'number', { settings: { min: 0, integer: true } }],
    ['skills', 'Навыки', 'enum', { multiple: true, options: ['Работа с клиентами', 'Аналитика', 'Управление командой', 'Документооборот'] }],
    ['experienceSummary', 'Краткое описание опыта', 'textarea'],
    ['salaryExpectation', 'Ожидания по зарплате', 'money', { settings: { currency: 'RUB', min: 0 } }],
  ] },
  { title: 'Документы и согласия', scope: 'lead', fields: [
    ['documents', 'Дополнительные документы', 'file', { multiple: true }],
    ['processingConsent', 'Согласие на обработку данных', 'boolean'],
    ['documentStatus', 'Комплект документов', 'enum', { options: ['На проверке', 'Требуются документы', 'Проверен'] }],
  ] },
  { title: 'Проверка HR', scope: 'lead', fields: [
    ['interviewAt', 'Дата и время собеседования', 'datetime'],
    ['recruiter', 'Проверяющий сотрудник', 'employee'],
    ['relatedCandidate', 'Связанный кандидат', 'entity'],
    ['reviewComment', 'Комментарий по проверке', 'comment'],
    ['interviewSummary', 'Итоги собеседования', 'richtext'],
  ] },
];

const sharedKeys = new Set(['name', 'birthDate', 'city', 'phone', 'email']);
export const demoFieldId = (key: string) => sharedKeys.has(key) ? idForKey(key) : `demo:${key}`;
export const demoCandidateTemplateId = (programId: string) => `${programId}:candidate-review-card`;

export function demoCandidateTemplate(programId: string): Card {
  return {
    id: demoCandidateTemplateId(programId), programId, title: 'Подбор кандидата', version: 1,
    updatedAt: '2026-11-23', updatedBy: 'HRM',
    tabs: [{ title: 'Карточка кандидата', groups: blocks.map(block => ({
      title: block.title,
      fields: block.fields.map(([key, label]) => ({
        fieldId: demoFieldId(key), label, visible: block.title !== 'Проверка HR',
        required: false, hr: block.title === 'Проверка HR' || undefined,
      })),
    })) }],
  };
}

export function screeningCandidateTemplate(programId: string): Card {
  const template = demoCandidateTemplate(programId);
  template.id += ':screening';
  template.title = 'Первичный отбор';
  template.tabs[0].groups = template.tabs[0].groups.filter(group => group.title !== 'Паспорт');
  return template;
}

export function ensureDemoCandidateTemplate(state: HrmState, programId: string) {
  const existing = state.templates.find(card => card.id === demoCandidateTemplateId(programId));
  if (existing) return existing;
  for (const { title, scope, fields } of blocks) for (const [key, label, type, options] of fields) {
    const id = demoFieldId(key);
    state.definitions[id] ??= { id, key: id, label, type, scope, source: 'system', section: title, ...options };
  }
  const template = demoCandidateTemplate(programId);
  state.templates.push(template);
  return template;
}

const firstNames = ['Алина', 'Роман', 'Кира', 'Илья', 'Полина', 'Артём', 'Вера', 'Денис'];
const lastNames = ['Северова', 'Леснов', 'Озерова', 'Речной', 'Ветрова', 'Волнин', 'Луговая', 'Синицын'];
const cities = ['Казань', 'Елабуга', 'Ижевск', 'Уфа', 'Пермь'];

function growPool(state: HrmState, pool: number[], count: number) {
  for (let index = 0; index < count; index++) {
    const id = state.nextId++;
    const ordinal = pool.length;
    const variant = id % firstNames.length;
    const name = `${lastNames[(variant + Math.floor(ordinal / firstNames.length) * 2) % lastNames.length]} ${firstNames[variant]}`;
    const birth = `${1990 + id % 15}-${String(1 + id % 12).padStart(2, '0')}-${String(1 + id % 27).padStart(2, '0')}`;
    const city = cities[id % cities.length];
    const email = `candidate-${id}@example.test`;
    const phone = `+7000${String(id).padStart(7, '0').slice(-7)}`;
    const entries = {
      name, birthDate: birth, city, phone, email,
      candidateGender: variant % 2 ? 'Мужской' : 'Женский',
      passportSeries: '00 00', passportNumber: String(id).padStart(6, '0').slice(-6),
      passportDate: `${Number(birth.slice(0, 4)) + 18}-06-15`,
      passportIssuer: 'Учебный отдел документов', passportCode: '000-000',
      registrationAddress: `${city}, Демо-улица, ${1 + id % 30}`,
      experienceYears: id % 13, salaryExpectation: { amount: 45_000 + id % 10 * 5_000, currency: 'RUB' },
      education: [{ id: `education-${id}`, kind: educationKinds[id % educationKinds.length] }],
    };
    const values = Object.fromEntries(Object.entries(entries).map(([key, value]) => [demoFieldId(key), { value }]));
    values[idForKey('source')] = { value: 'Демо-пул' };
    state.candidates[id] = { id, values };
    pool.push(id);
  }
}

export function populateFunnel(state: HrmState, funnel: FunnelConfig, random = Math.random) {
  // The legacy programme fixtures occupy their own fixed ranges below this ID.
  state.nextId = Math.max(state.nextId, 20_000);
  const pools = state.demoCandidatePools ??= {};
  const pool = pools[funnel.programId] ??= [];
  if (!pool.length) growPool(state, pool, 120);
  const active = new Set(Object.values(state.leads).filter(lead => lead.active).map(lead => lead.candidateId));
  const available = pool.filter(id => state.candidates[id] && !state.candidates[id].mergedInto && !active.has(id));
  const count = 40 + Math.floor(random() * 21);
  if (available.length < count) {
    const previousSize = pool.length;
    growPool(state, pool, 120);
    available.push(...pool.slice(previousSize));
  }
  const date = new Date().toISOString();
  for (let index = 0; index < count; index++) {
    const selected = index + Math.floor(random() * (available.length - index));
    [available[index], available[selected]] = [available[selected], available[index]];
    const candidateId = available[index];
    const id = state.nextId++;
    state.leads[id] = {
      id, candidateId, funnelId: funnel.id, stageId: funnel.startStageId, owner: 'Анна Смирнова',
      created: date, lastActivity: date, active: true, archived: false, technical: false,
      previous: '', reason: '', values: {}, automationOnActivation: true,
    };
    state.events.unshift({
      id: crypto.randomUUID(), personId: candidateId, attemptId: 'participation-' + id,
      process: funnel.title, type: 'added', categories: ['system'], date, author: 'HRM',
      title: 'Добавлен в воронку из демо-пула',
    });
  }
  return count;
}
