'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, ClipboardList, FilePlus2, Maximize2, Minus, Plus, UserRound, X } from 'lucide-react';
import {
  Button, Card, CheckBox, Color, IconButton, Input, InputFiles, InputNumber, ListItem, Modal, ProgressBar, SearchAutocomplete,
  Segmented, Select, Size, Switcher, TextArea, TextColor, Type,
} from '@games-alabuga/ui-kit-dev-redesign';

import { LAB_PROFILE } from '@/components/design-lab/navigation';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { demoVacancyFunnels, dropRetiredDemoVacancy } from '@/lib/requests/vacancy-links';
import { isProfileLinked, useLinkedProfiles } from '@/lib/hrm/linked-profile';
import { cities, examplePlacements, publicationPlatforms, readSavedPlacements } from '@/lib/requests/placements';
import { docxFields, parseRequestDocx } from '@/lib/requests/parse-request-docx';
import { VacancyWorkspace } from './vacancy-workspace';
import './requests.css';

type RequestView = 'structure' | 'list';

const parameterGroups = [
  { title: 'Основная информация', fields: [
    { key: 'vacancyName', label: 'Название вакансии' },
    { key: 'specialization', label: 'Специализация' },
    { key: 'experience', label: 'Опыт работы', options: ['Без опыта', 'От 1 года до 3 лет', 'От 3 до 6 лет', 'Более 6 лет'] },
    { key: 'skills', label: 'Ключевые навыки' },
  ] },
  { title: 'Описание вакансии', fields: [
    { key: 'duties', label: 'Обязанности', multiline: true },
    { key: 'requirements', label: 'Требования', multiline: true },
    { key: 'conditions', label: 'Условия работы', multiline: true },
  ] },
  { title: 'Место и режим работы', fields: [
    { key: 'city', label: 'Города подбора' },
    { key: 'location', label: 'Адрес работы' },
    { key: 'workFormat', label: 'Формат работы', options: ['На месте работодателя', 'Удалённо', 'Гибрид', 'Разъездной'] },
    { key: 'employment', label: 'Тип занятости', options: ['Полная занятость', 'Частичная занятость', 'Проектная работа', 'Вахта'] },
    { key: 'schedule', label: 'График работы' },
    { key: 'hours', label: 'Рабочие часы в день' },
  ] },
  { title: 'Оплата работы', fields: [
    { key: 'salaryFrom', label: 'Доход от' },
    { key: 'salaryTo', label: 'Доход до' },
    { key: 'currency', label: 'Валюта', options: ['RUB', 'KZT', 'BYN', 'USD', 'EUR'] },
    { key: 'salaryPeriod', label: 'Период оплаты', options: ['За месяц', 'За смену', 'За час', 'За вахту', 'За услугу'] },
    { key: 'tax', label: 'Сумма', options: ['На руки', 'До вычета налогов'] },
    { key: 'salary', label: 'Оплата из исходного ТЗ' },
  ] },
  { title: 'Внутреннее ТЗ для HR', fields: [
    { key: 'reason', label: 'Причина подбора' },
    { key: 'deadline', label: 'Желаемый срок выхода' },
    { key: 'education', label: 'Образование', multiline: true },
    { key: 'hrComment', label: 'Уточнения HR', multiline: true },
    { key: 'additionalRequirements', label: 'Дополнительные требования', multiline: true },
    { key: 'travel', label: 'Командировки' },
    { key: 'interviewFormat', label: 'Формат интервью' },
    { key: 'interviewQuestions', label: 'Вопросы для интервью', multiline: true },
  ] },
] as const;
type ParameterKey = (typeof parameterGroups)[number]['fields'][number]['key'];
type RequestParameters = Partial<Record<ParameterKey, string>>;
type RecruitmentAction = 'requirements' | 'vacancy';
type Submission = {
  id: string;
  createdAt: string;
  statusAt?: string;
  kind?: RecruitmentAction;
  requester?: string;
  docxImport?: {
    previousRequest?: Submission['request'];
    previousStatusAt?: string;
  };
  review?: 'received' | 'clarify' | 'accepted';
  questions?: { question: string; answer?: string }[];
  recipients?: string[];
  deliveries?: { at: string; recipients: string[] }[];
  sourceRequestId?: string;
  sourceVacancyId?: string;
  funnelId?: string;
  staffTitle?: string;
  request: RequestParameters & { team: string; position: string; headcount: string; moduleId?: string; slotId?: string };
};
const storageKey = 'hrm.requests.local-hr.v1';
const deletedVacanciesKey = 'hrm.deleted-vacancies.v1';
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });
function StatusDate({ item }: { item: Submission }) {
  const date = item.statusAt ?? (item.review === 'accepted' || item.questions?.length ? undefined : item.createdAt);
  return date ? <time className="status-date" dateTime={date} title="Дата присвоения статуса">{dateFormat.format(new Date(date))}</time> : null;
}

const ssrBriefs: Submission[] = [
  { id: 'ssr-backend-brief', createdAt: '2026-11-23T07:00:00Z', kind: 'requirements', review: 'received', requester: 'Алексей Новиков',
    request: { moduleId: 'ssr', team: 'ССР · Дизайн-1', slotId: 'ssr-backend', headcount: '1', position: 'Младший backend-разработчик',
      duties: 'Разрабатывать методы внутреннего API и покрывать их тестами.', requirements: 'Python, SQL и опыт разработки REST API.',
      salary: '110 000 ₽ до вычета налогов', schedule: '5/2', location: 'Елабуга', travel: 'Без командировок', deadline: '2027-01-15' } },
  { id: 'ssr-qa-brief', createdAt: '2026-11-23T08:00:00Z', kind: 'requirements', review: 'received', requester: 'Дарья Волкова',
    request: { moduleId: 'ssr', team: 'ССР · Дизайн-1', slotId: 'ssr-qa', headcount: '1', position: 'Младший специалист по тестированию',
      duties: 'Проверять сервисы команды перед выпуском.', requirements: 'Опыт тестирования API. Уровень автоматизации предстоит уточнить.' } },
];
const exampleUpiRequest: Submission = {
  id: 'example-upi-request', createdAt: '2026-11-19T09:00:00Z', kind: 'requirements', review: 'received',
  requester: 'Максим Николаев',
  request: { team: 'УПИ · Проектный модуль', moduleId: 'upi', slotId: 'upi-analysis',
    position: 'Младший специалист по отчётности', headcount: '1',
    duties: 'Собирать данные по проектам и готовить сводные отчёты.',
    requirements: 'Excel, сводные таблицы и внимательность к данным.' },
};
const exampleVacancy: Submission = {
  id: 'example-upi-vacancy', sourceRequestId: exampleUpiRequest.id, createdAt: '2026-11-20T09:00:00Z', kind: 'vacancy', funnelId: demoVacancyFunnels['example-upi-vacancy'], staffTitle: 'Младший специалист',
  request: { team: 'УПИ · Проектный модуль', moduleId: 'upi', slotId: 'upi-analysis', position: 'Младший специалист по отчётности',
    headcount: '1', skills: 'Excel, сводные таблицы', workFormat: 'На месте работодателя',
    employment: 'Полная занятость', city: [...new Set(examplePlacements.filter(item => item.vacancyId === 'example-upi-vacancy').map(item => item.city))].join(', '), experience: 'Без опыта', schedule: '2/2' },
};
const exampleSimilarVacancies: Submission[] = [
  {
    id: 'example-ssr-backend-vacancy', createdAt: '2026-11-18T09:00:00Z', kind: 'vacancy', funnelId: demoVacancyFunnels['example-ssr-backend-vacancy'], staffTitle: 'Младший специалист',
    request: {
      moduleId: 'ssr', team: 'ССР · Дизайн-1', position: 'Младший backend-разработчик', headcount: '1',
      city: 'Елабуга', experience: 'От 1 года до 3 лет', schedule: '5/2', employment: 'Полная занятость',
      skills: 'Python, SQL, Git', duties: 'Поддерживать API и писать тесты для новых методов.',
      requirements: 'Знание Python и SQL, опыт работы с REST API.',
    },
  },
  {
    id: 'example-ssr-qa-vacancy', createdAt: '2026-11-19T09:00:00Z', kind: 'vacancy', funnelId: demoVacancyFunnels['example-ssr-qa-vacancy'], staffTitle: 'Младший специалист',
    request: {
      moduleId: 'ssr', team: 'ССР · Дизайн-1', position: 'Младший специалист по тестированию', headcount: '1',
      city: 'Набережные Челны', experience: 'Без опыта', schedule: '5/2', employment: 'Полная занятость',
      skills: 'Postman, SQL, тест-дизайн', duties: 'Проверять API и описывать найденные дефекты.',
      requirements: 'Умение составлять тест-кейсы и воспроизводить ошибки.',
    },
  },
];

const fieldKeys = parameterGroups.flatMap(group => group.fields.map(field => field.key));

function recruitmentStatus(item: Submission) {
  if (item.review === 'clarify') return 'На дозаполнении';
  if (item.kind === 'requirements') return item.review === 'received' || item.requester || item.request.requirements || item.request.duties ? 'Требования получены' : 'Требования запрошены';
  if (item.kind === 'vacancy') return 'Вакансия создана';
  return 'Заявка создана';
}

function recruitmentTitle(item: Submission) {
  if (item.kind === 'requirements') return 'Запрос требований';
  if (item.kind === 'vacancy') return 'Вакансия';
  return 'Заявка на подбор';
}

type StaffVacancy = { slotId: string; title: string };
type StaffMember = { name: string; title: string; reports?: StaffNode[] };
type StaffNode = StaffMember | StaffVacancy;
type StaffUnit = { id: string; name: string; lead: StaffMember };

type JuniorPosition = string | { slotId: string };
type DemoSpecialist = { name: string; juniors: [JuniorPosition, JuniorPosition] };
type DemoTeam = { lead: string; specialists: [DemoSpecialist, DemoSpecialist] };

function demoUnit(id: string, name: string, manager: string, chief: string, teams: [DemoTeam, DemoTeam]): StaffUnit {
  return {
    id,
    name,
    lead: {
      name: manager,
      title: 'Руководитель проекта',
      reports: [{
        name: chief,
        title: 'Главный специалист',
        reports: teams.map(team => ({
          name: team.lead,
          title: 'Ведущий специалист',
          reports: team.specialists.map(specialist => ({
            name: specialist.name,
            title: 'Специалист',
            reports: specialist.juniors.map(junior => typeof junior === 'string'
              ? { name: junior, title: 'Младший специалист' }
              : { slotId: junior.slotId, title: 'Младший специалист' }),
          })),
        })),
      }],
    },
  };
}

const demoStaff = [
  demoUnit('ssr', 'ССР · Дизайн-1', 'Роман Зайцев', 'Елена Морозова', [
    { lead: 'Алексей Новиков', specialists: [
      { name: 'Виктор Панов', juniors: ['Алина Белова', { slotId: 'ssr-backend' }] },
      { name: 'Наталья Егорова', juniors: ['Даниил Кузнецов', { slotId: 'ssr-support' }] },
    ] },
    { lead: 'Дарья Волкова', specialists: [
      { name: 'Михаил Громов', juniors: ['Кирилл Орлов', { slotId: 'ssr-qa' }] },
      { name: 'Тимур Мельников', juniors: ['Лидия Исаева', 'Всеволод Ким'] },
    ] },
  ]),
  demoUnit('upi', 'УПИ · Проектный модуль', 'Оксана Баранова', 'Рустам Ахметов', [
    { lead: 'Екатерина Антонова', specialists: [
      { name: 'Степан Карпов', juniors: ['Ксения Федотова', { slotId: 'upi-projects' }] },
      { name: 'Дарья Гусева', juniors: ['Юлия Виноградова', 'Андрей Денисов'] },
    ] },
    { lead: 'Владислав Ершов', specialists: [
      { name: 'Полина Сергеева', juniors: ['Никита Захаров', 'Виктория Козлова'] },
      { name: 'Максим Николаев', juniors: ['Сергей Куликов', { slotId: 'upi-analysis' }] },
    ] },
  ]),
];

function staffNodes(node: StaffNode): StaffNode[] {
  return 'slotId' in node ? [node] : [node, ...(node.reports ?? []).flatMap(staffNodes)];
}

function staffKey(node: StaffNode) {
  return 'slotId' in node ? node.slotId : node.name;
}

function initials(name: string) {
  return name.split(' ').map(part => part[0]).slice(0, 2).join('');
}

const staffCard = { width: 146, height: 82, columnGap: 12, rowGap: 26, padding: 20 };
type ChartCard = { node: StaffNode; parent?: string; x: number; y: number };
type ChartLine = { x: number; y: number; width: number; height: number };

function layoutStaff(root: StaffNode) {
  const cards: ChartCard[] = [];
  const lines: ChartLine[] = [];
  const { width, height, columnGap, rowGap, padding } = staffCard;
  let leaves = 0;
  let lastRow = 0;

  function place(node: StaffNode, depth: number, parent?: string): ChartCard {
    lastRow = Math.max(lastRow, depth);
    const y = padding + depth * (height + rowGap);
    const children = 'name' in node
      ? (node.reports ?? []).map(child => place(child, depth + 1, node.name))
      : [];
    const first = children[0];
    const last = children.at(-1);
    const x = first && last
      ? (first.x + last.x) / 2
      : padding + leaves++ * (width + columnGap);

    if (first && last) {
      const mid = y + height + rowGap / 2;
      lines.push({ x: x + width / 2, y: y + height, width: 1, height: rowGap / 2 });
      if (first !== last) lines.push({ x: first.x + width / 2, y: mid, width: last.x - first.x + 1, height: 1 });
      children.forEach(child => lines.push({ x: child.x + width / 2, y: mid, width: 1, height: rowGap / 2 }));
    }

    const card = { node, parent, x, y };
    cards.push(card);
    return card;
  }

  place(root, 0);
  cards.sort((a, b) => a.y - b.y || a.x - b.x);
  return {
    cards,
    lines,
    width: padding * 2 + leaves * (width + columnGap) - columnGap,
    height: padding * 2 + lastRow * (height + rowGap) + height,
  };
}

const staffStates = { employee: 'Сотрудник', vacant: 'Свободная клетка', requirements: 'Ждём требования', requested: 'В подборе' };
function StaffCard({ card, request, selected, previewState, onSelect }: {
  card: ChartCard;
  previewState: string | null;
  request?: Submission;
  selected: boolean;
  onSelect: (node: StaffNode) => void;
}) {
  const { node, parent, x, y } = card;
  const vacancy = 'slotId' in node;
  const state = request?.kind === 'requirements' ? 'requirements' : request ? 'requested' : vacancy ? 'vacant' : 'employee';
  return (
    <li className="staff-chart-cell" style={{ left: x, top: y, width: staffCard.width, height: staffCard.height }}>
      <button type="button" className="staff-person"
        data-state={state} data-muted={previewState !== null && previewState !== state}
        aria-pressed={selected} aria-description={parent ? `Прямое подчинение: ${parent}` : undefined}
        onClick={() => onSelect(node)}>
        <strong>{vacancy ? node.title : node.name}</strong>
        <span className="staff-position">{request ? recruitmentStatus(request) : vacancy ? 'Свободная клетка' : node.title}</span>
        <span className="staff-person-icon" aria-hidden="true">
          {request ? <ClipboardList size={13} /> : vacancy ? <Plus size={15} /> : <UserRound size={13} />}
        </span>
      </button>
    </li>
  );
}

function StaffSummary({ unit, nodes, requestsBySlot, onUnitChange, onSelect }: {
  onUnitChange: (unit: StaffUnit) => void;
  unit: StaffUnit;
  nodes: StaffNode[];
  requestsBySlot: ReadonlyMap<string, Submission>;
  onSelect: (node: StaffNode) => void;
}) {
  const [details, setDetails] = useState(false);
  const [includeJunior, setIncludeJunior] = useState(true);
  const [openRoles, setOpenRoles] = useState<ReadonlySet<string>>(() => new Set());

  const modulePicker = <Select
    className="module-picker"
    label="Отдел или модуль"
    size={Size.Sm}
    clearable={false}
    matchTriggerWidth
    value={unit.id}
    options={demoStaff.map(item => ({ value: item.id, label: item.name }))}
    onValueChange={value => {
      const next = demoStaff.find(item => item.id === value);
      if (next) onUnitChange(next);
    }}
  />;
  const counted = nodes.filter(node => includeJunior || node.title !== 'Младший специалист');
  const occupied = counted.filter(node => !('slotId' in node)).length;
  const fill = Math.round(occupied / counted.length * 1000) / 10;
  return (
    <aside className="staff-summary" aria-label="Статистика">
      <div className="stat-content">
        {modulePicker}
        <Segmented
          size={Size.Sm}
          value={details ? 'details' : 'stats'}
          options={[{ label: 'Статистика', value: 'stats' }, { label: 'Детализация', value: 'details' }]}
          onChange={value => setDetails(value === 'details')}
        />
        <label className="junior-toggle">С учётом МС
          <Switcher size={Size.Sm} checked={includeJunior} onChange={() => setIncludeJunior(value => !value)} />
        </label>
        {details ? <div className="staff-roster" aria-label="Штатные клетки по должностям" tabIndex={0}>
          {Array.from(new Set(counted.map(node => node.title))).map(title => {
            const positions = counted.filter(node => node.title === title);
            const hiringSlots = new Set(positions.filter(node => {
              const record = 'slotId' in node && requestsBySlot.get(node.slotId);
              return record && record.kind !== 'requirements';
            }));
            const hiring = hiringSlots.size;
            const waiting = positions.filter(node => 'slotId' in node && !hiringSlots.has(node));
            const ordered = [...hiringSlots, ...waiting, ...positions.filter(node => 'name' in node)];
            const open = openRoles.has(title);
            function toggleRole() {
              setOpenRoles(current => {
                const next = new Set(current);
                if (next.has(title)) next.delete(title);
                else next.add(title);
                return next;
              });
            }
            return <Card key={unit.id + title} className="staff-role-card" size={Size.Xs}>
              <Card.Header className="staff-role-toggle" role="button" tabIndex={0} aria-expanded={open}
                onClick={toggleRole}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleRole(); }
                }}>
                <Card.HeaderText>
                  <Card.Title as="span">{title}</Card.Title>
                  {waiting.length > 0 && <Card.Subtitle as="span" color={TextColor.Warning}>Нужен подбор · {waiting.length}</Card.Subtitle>}
                  {hiring > 0 && <Card.Subtitle as="span" color={TextColor.Brand}>В подборе · {hiring}</Card.Subtitle>}
                </Card.HeaderText>
                <ChevronDown size={16} className={open ? undefined : 'is-collapsed'} aria-hidden="true" />
              </Card.Header>
              {open && <Card.Content>
                <ul>{ordered.map(node => {
                  const member = 'name' in node;
                  const record = member ? undefined : requestsBySlot.get(node.slotId);
                  const manager = member ? undefined : nodes.find(person => 'name' in person && person.reports?.includes(node));
                  return <li key={staffKey(node)}><ListItem size={Size.Xs} onClick={() => onSelect(node)}
                    title={member ? node.name : hiringSlots.has(node) ? 'В подборе' : 'Нужен подбор'}
                    suffix={member ? 'Занято' : [manager && 'name' in manager ? 'Руководитель · ' + manager.name : '', record?.kind === 'requirements' ? recruitmentStatus(record) : ''].filter(Boolean).join(' · ')} /></li>;
                })}</ul>
              </Card.Content>}
            </Card>;
          })}
        </div> : <>
          <dl className="staff-metrics">
            <div><dt>Всего клеток</dt><dd>{counted.length}</dd></div>
            <div><dt>Заполнено клеток</dt><dd>{occupied}</dd></div>
            <div><dt>Свободно клеток</dt><dd>{counted.length - occupied}</dd></div>
          </dl>
          <ProgressBar title="Заполненность" progress={fill} showStatusLabel labelPosition="top" />
        </>}
      </div>
    </aside>
  );
}

function submissionUnit(item: Submission) {
  const { moduleId, team, slotId } = item.request;
  return demoStaff.find(unit => moduleId ? unit.id === moduleId :
    team === unit.name || slotId?.startsWith(unit.id + '-'));
}

function readSubmissions(): Submission[] {
  const raw = localStorage.getItem(storageKey);
  const records: Submission[] = dropRetiredDemoVacancy(raw ? JSON.parse(raw) : []);
  for (const item of records) {
    if (item.request.team === 'ССР · Команда разработки') item.request.team = 'ССР · Дизайн-1';
  }
  for (const item of records) {
    if (item.kind === 'requirements' && item.review === 'received' && !item.requester && !item.questions?.length && !item.docxImport) {
      item.docxImport = {};
    }
  }
  for (const example of [exampleVacancy, ...exampleSimilarVacancies, exampleUpiRequest, ...ssrBriefs]) {
    if (!records.some(item => item.id === example.id)) records.push(example);
  }
  const demo = records.find(item => item.id === exampleVacancy.id);
  if (demo) demo.sourceRequestId ??= exampleUpiRequest.id;
  if (demo?.request.city === 'Елабуга' && !demo.request.vacancyName) demo.request.city = exampleVacancy.request.city;
  for (const item of records) {
    if (item.kind === 'vacancy' && !item.funnelId && demoVacancyFunnels[item.id]) item.funnelId = demoVacancyFunnels[item.id];
  }
  const deleted: string[] = JSON.parse(localStorage.getItem(deletedVacanciesKey) ?? '[]');
  return records.filter(item => !deleted.includes(item.id));
}

function CityPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selected = cities(value);
  const [custom, setCustom] = useState('');
  function add() {
    const name = custom.trim().replaceAll(',', ' ');
    if (!name) return;
    if (!selected.some(city => city.toLowerCase() === name.toLowerCase())) onChange([...selected, name].join(', '));
    setCustom('');
  }
  return <fieldset className="city-picker"><legend>Города подбора</legend>
    <div>{Array.from(new Set(['Елабуга', 'Набережные Челны', 'Казань', ...selected])).map(city =>
      <CheckBox key={city} size={Size.Sm} label={city} checked={selected.includes(city)} onChange={event =>
        onChange((event.target.checked ? [...selected, city] : selected.filter(name => name !== city)).join(', '))} />
    )}</div>
    <div className="kit-inline">
      <Input aria-label="Другой город" placeholder="Другой город" size={Size.Sm} clearable={false} value={custom} onChange={event => setCustom(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} />
      <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} disabled={!custom.trim()} onClick={add}>Добавить</Button>
    </div>
  </fieldset>;
}

function RequestDetails({ request }: { request: Submission }) {
  return (
    <>
      <div className="inspector-identity">
        <span className="inspector-avatar" aria-hidden="true"><ClipboardList size={22} /></span>
        <div><h3>{request.request.position}</h3><p>{request.request.team}</p></div>
      </div>
      <dl className="inspector-facts">
        <div className="inspector-fact-wide"><dt>Статус</dt><dd>{recruitmentStatus(request)} <StatusDate item={request}/></dd></div>
      </dl>
      {request.recipients?.length ? <p>Получатели запроса · {request.recipients.join(", ")}</p> : null}
      {request.deliveries && request.deliveries.length > 1 && <details><summary>История запросов · {request.deliveries.length}</summary>
        <ul>{request.deliveries.map((delivery, i) => <li key={i}>{new Date(delivery.at).toLocaleString('ru-RU')} · {delivery.recipients.join(', ')}</li>)}</ul>
      </details>}
      {request.questions?.map((entry, i) => <div className="inspector-detail-group" key={i}><h4>Уточнение {i + 1}</h4>
        <p>{entry.question}</p>{entry.answer && <p>Ответ ЛПР · {entry.answer}</p>}</div>)}
      {request.docxImport ? <p>Источник ТЗ · DOCX</p> : request.requester && <p>Требования от ЛПР · {request.requester}</p>}
      {request.sourceRequestId && <p>Основание вакансии · требования ЛПР</p>}
      {parameterGroups.map(group => {
        const details = group.fields.filter(field => field.key !== 'vacancyName' && request.request[field.key]);
        return details.length > 0 ? (
          <section className="inspector-detail-group" key={group.title}>
            <h4>{group.title}</h4>
            <dl>{details.map(field => <div key={field.key}><dt>{field.label}</dt><dd>{request.request[field.key]}</dd></div>)}</dl>
          </section>
        ) : null;
      })}
    </>
  );
}

export function RequestsScreen() {
  const pathname = usePathname();
  const router = useRouter();
  const templatesOpen = pathname === '/message-templates' || pathname === '/vacancies/templates';
  const vacanciesOpen = pathname.startsWith('/vacancies');
  const vacancyPath = pathname.startsWith('/vacancies/') ? decodeURIComponent(pathname.slice('/vacancies/'.length).split('/')[0] ?? '') : '';
  const vacancyId = templatesOpen ? 'templates' : vacancyPath;
  const view: RequestView = pathname.startsWith('/requests/list') ? 'list' : 'structure';
  const listRequestId = pathname.startsWith('/requests/list/')
    ? decodeURIComponent(pathname.slice('/requests/list/'.length).split('/')[0] ?? '') || null
    : null;
  function setView(next: RequestView) {
    router.push(next === 'list' ? '/requests/list' : '/requests');
  }
  function setListRequestId(id: string | null) {
    router.push(id ? `/requests/list/${encodeURIComponent(id)}` : '/requests/list');
  }
  const [unit, setUnit] = useState(demoStaff[0]);
  useEffect(() => {
    if (!listRequestId) return;
    try {
      const record = readSubmissions().find(item => item.id === listRequestId);
      const linkedUnit = record && submissionUnit(record);
      if (linkedUnit) setUnit(linkedUnit);
    } catch { /* The workspace handles unavailable local storage. */ }
  }, [listRequestId]);
  const [selected, setSelected] = useState<StaffNode | null>(null);
  const [parameters, setParameters] = useState<RequestParameters>({});
  const [briefOpen, setBriefOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [docxOpen, setDocxOpen] = useState(false);
  const [originOpen, setOriginOpen] = useState(false);
  const [recipientNames, setRecipientNames] = useState<string[]>([]);
  const [emailText, setEmailText] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [vacancyFunnelId, setVacancyFunnelId] = useState('');
  const [placementChannel, setPlacementChannel] = useState('');
  const [placementCities, setPlacementCities] = useState<string | null>(null);
  const linkedProfiles = useLinkedProfiles();
  const { state: hrmState } = useHrm();
  const funnelOptions = hrmState.funnels.filter(funnel => !funnel.archived).map(funnel => ({ value: funnel.id, label: funnel.title }));
  const editedFields = useRef(new Set<ParameterKey>());
  const [editingVacancy, setEditingVacancy] = useState(false);
  const [vacancyStep, setVacancyStep] = useState(0);
  const [confirmed, setConfirmed] = useState([false, false]);
  const ledgerRoot = useRef<HTMLDivElement>(null);
  const [allSubmissions, setSubmissions] = useState<Submission[]>([]);
  const [loaded, setLoaded] = useState(false);
  const docxRead = useRef(0);
  const [docxData, setDocxData] = useState<Awaited<ReturnType<typeof parseRequestDocx>> | null>(null);
  const [docxSelection, setDocxSelection] = useState(docxFields);
  const [docxError, setDocxError] = useState('');
  const [importingDocx, setImportingDocx] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [search, setSearch] = useState('');
  const [previewState, setPreviewState] = useState<string | null>(null);
  const [scale, setScale] = useState(0.9);
  const initialScaleApplied = useRef(false);
  const camera = useRef<{ x: number; y: number } | null>(null);
  const chartViewport = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const inspectorTrigger = useRef<HTMLElement | null>(null);
  const professionalSubmissions = allSubmissions.filter(item => submissionUnit(item));
  const submissions = professionalSubmissions.filter(item => submissionUnit(item) === unit);
  const nodes = staffNodes(unit.lead);
  const chartLayout = layoutStaff(unit.lead);
  const query = search.trim().toLocaleLowerCase('ru');
  const matches = query ? nodes.filter(node => `${'name' in node ? node.name : ''} ${node.title}`.toLocaleLowerCase('ru').includes(query)) : [];
  const requestsBySlot = new Map<string, Submission>();
  submissions.forEach(item => {
    const slotId = item.request.slotId;
    if (!slotId) return;
    const current = requestsBySlot.get(slotId);
    if (!current || (current.kind === 'requirements' && (
      item.kind === 'vacancy' || (recruitmentStatus(current) === 'Требования запрошены' && item.kind === 'requirements' && recruitmentStatus(item) !== 'Требования запрошены')
    ))) requestsBySlot.set(slotId, item);
  });
  const listedRequest = view === 'list' ? submissions.find(item => item.id === listRequestId) : undefined;
  const currentNode = view === 'list'
    ? nodes.find(node => 'slotId' in node && node.slotId === listedRequest?.request.slotId)
    : selected;
  const slot = currentNode && 'slotId' in currentNode ? currentNode : null;
  const member = selected && 'name' in selected ? selected : null;
  const activeRequest = view === 'list'
    ? listedRequest
    : slot ? requestsBySlot.get(slot.slotId) : undefined;
  const showInspector = view === 'structure' ? Boolean(selected) : Boolean(activeRequest);
  const InspectorPanel = view === 'list' ? 'dialog' : 'aside';
  useEffect(() => {
    const panel = inspector.current;
    if (panel instanceof HTMLDialogElement && !panel.open) panel.showModal();
  }, [showInspector, view, vacanciesOpen, loaded]);

  const [originUnit, setOriginUnit] = useState(unit);
  const [originSlotId, setOriginSlotId] = useState('');
  const [originId, setOriginId] = useState('');
  const [vacancyContext, setVacancyContext] = useState<{ unit: StaffUnit; slotId?: string; source?: Submission; editId?: string } | null>(null);
  const freeCells = demoStaff.flatMap(team => {
    const members = staffNodes(team.lead);
    return members.flatMap(node => {
      if (!('slotId' in node) || allSubmissions.some(item => item.kind === 'vacancy' && item.request.slotId === node.slotId)) return [];
      const manager = members.find(person => 'name' in person && person.reports?.includes(node));
      return [{ team, node, managerName: manager && 'name' in manager ? manager.name : '' }];
    });
  });
  const originCell = freeCells.find(cell => cell.node.slotId === originSlotId);
  const eligibleRequests = professionalSubmissions.filter(item => item.kind === 'requirements' &&
    originCell && item.request.slotId === originCell.node.slotId &&
    recruitmentStatus(item) !== 'Требования запрошены' &&
    !allSubmissions.some(vacancy => vacancy.kind === 'vacancy' &&
      (vacancy.sourceRequestId === item.id || Boolean(item.request.slotId && item.request.slotId === vacancy.request.slotId))));
  const vacancyUnit = vacancyContext?.unit ?? unit;
  const vacancySlotId = vacancyContext ? vacancyContext.slotId : slot?.slotId;
  const vacancyStaffTitle = vacancyContext
    ? staffNodes(vacancyUnit.lead).find(node => 'slotId' in node && node.slotId === vacancySlotId)?.title
    : slot?.title;
  const slotRecord = slot && requestsBySlot.get(slot.slotId);
  const canCreateVacancy = Boolean(slot) && slotRecord?.kind !== 'vacancy';
  const brief = vacancyContext ? vacancyContext.source : slot && submissions.find(item => item.kind === 'requirements' &&
    item.request.slotId === slot.slotId && fieldKeys.some(key => item.request[key]?.trim()));
  const publishedVacancyIds = new Set(examplePlacements.map(ad => ad.vacancyId));
  if (loaded) for (const item of professionalSubmissions) {
    if (item.kind === 'vacancy' && readSavedPlacements(item.id).length) publishedVacancyIds.add(item.id);
  }
  const suggestions = professionalSubmissions.filter(item => {
    if (item.kind !== 'vacancy' || submissionUnit(item) !== vacancyUnit || !publishedVacancyIds.has(item.id)) return false;
    if (!vacancyStaffTitle) return true;
    const oldCell = demoStaff.flatMap(team => staffNodes(team.lead)).find(node => 'slotId' in node && node.slotId === item.request.slotId);
    return (item.staffTitle ?? oldCell?.title ?? item.request.position) === vacancyStaffTitle;
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const template = suggestions.find(item => item.id === templateId);
  const vacancyFormOpen = (vacancyContext !== null || canCreateVacancy) && editingVacancy;

  useEffect(() => {
    function refresh() {
      try {
        setSubmissions(readSubmissions());
      } catch {
        setSubmissions([]);
      } finally {
        setLoaded(true);
      }
    }

    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);

  useEffect(() => {
    const chart = chartViewport.current;
    if (!chart) return;
    if (!initialScaleApplied.current) {
      initialScaleApplied.current = true;
      const upperLevelsWidth = 5 * (staffCard.width + staffCard.columnGap);
      setScale(Math.min(0.9, Math.max(0.6, chart.clientWidth / upperLevelsWidth)));
    }
    const center = camera.current;
    chart.scrollLeft = center ? center.x * scale - chart.clientWidth / 2 : (chart.scrollWidth - chart.clientWidth) / 2;
    if (center) chart.scrollTop = center.y * scale - chart.clientHeight / 2;
    camera.current = null;
  }, [loaded, scale, view]);

  function zoomChart(next: number) {
    const chart = chartViewport.current;
    const constrained = Math.min(1.3, Math.max(0.25, next));
    if (!chart || constrained === scale) return;
    camera.current = {
      x: (chart.scrollLeft + chart.clientWidth / 2) / scale,
      y: (chart.scrollTop + chart.clientHeight / 2) / scale,
    };
    setScale(constrained);
  }

  function fitChart() {
    const chart = chartViewport.current;
    if (!chart) return;
    const fit = Math.min(1, chart.clientWidth / chartLayout.width, chart.clientHeight / chartLayout.height);
    camera.current = { x: chartLayout.width / 2, y: chartLayout.height / 2 };
    setScale(Math.max(0.25, fit));
    chart.scrollTo(0, 0);
  }

  function revealInspector() {
    requestAnimationFrame(() => inspector.current?.focus({ preventScroll: true }));
  }

  function selectNode(node: StaffNode | null, locate = false) {
    if (node && !inspector.current?.contains(document.activeElement)) {
      inspectorTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    setSelected(node);
    setVacancyContext(null);
    setEditingVacancy(false);
    setParameters({});
    setSaveError('');
    setSearch('');
    if (locate) {
      requestAnimationFrame(() => {
        chartViewport.current?.querySelector('[aria-pressed="true"]')
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }
    if (node) revealInspector();
  }

  function closeInspector() {
    if (view === 'list') {
      if (inspector.current instanceof HTMLDialogElement) inspector.current.close();
      setListRequestId(null);
    }
    else selectNode(null);
    inspectorTrigger.current?.focus({ preventScroll: true });
  }

  function cancelVacancy() {
    setVacancyContext(null);
    setEditingVacancy(false);
    setVacancyFunnelId('');
    setPlacementChannel('');
    setPlacementCities(null);
    setSaveError('');
  }

  function vacancyDefaults(example?: Submission, context = vacancyContext): RequestParameters {
    const source = context ? context.source : brief || activeRequest;
    const values: RequestParameters = { vacancyName: context ? source?.request.position ?? freeCells.find(cell => cell.node.slotId === context.slotId)?.node.title : activeRequest?.request.position ?? slot?.title,
      currency: 'RUB', salaryPeriod: 'За месяц' };
    for (const key of fieldKeys) {
      const value = source?.request[key] || example?.request[key];
      if (value) values[key] = value;
    }
    const answers = source?.questions?.filter(entry => entry.answer).map(entry => entry.question + ' — ' + entry.answer);
    if (answers?.length) values.hrComment = [source?.request.hrComment, ...answers].filter(Boolean).join('\n');
    return values;
  }

  function chooseTemplate(id: string) {
    const values = vacancyDefaults(suggestions.find(item => item.id === id));
    for (const key of editedFields.current) values[key] = parameters[key] ?? '';
    setParameters(values);
    setTemplateId(id);
    setConfirmed([false, false]);
  }

  function chooseVacancyOrigin(slotId = '') {
    setOriginUnit(unit);
    setOriginSlotId(slotId);
    setOriginId('');
    setOriginOpen(true);
  }

  function openVacancyForm(context: typeof vacancyContext = null) {
    const values = vacancyDefaults(undefined, context);
    setVacancyContext(context);
    editedFields.current.clear();
    setTemplateId('');
    setConfirmed([false, false]);
    setVacancyStep(0);
    setParameters(values);
    setVacancyFunnelId('');
    setPlacementChannel('');
    setPlacementCities(null);
    setSaveError('');
    setEditingVacancy(true);
  }

  function editVacancy(id: string) {
    const item = professionalSubmissions.find(record => record.id === id && record.kind === 'vacancy');
    const team = item && submissionUnit(item);
    if (!item || !team) return;
    openVacancyForm({ unit: team, slotId: item.request.slotId, editId: id });
    setParameters({ ...item.request, vacancyName: item.request.position });
    setVacancyFunnelId(item.funnelId ?? '');
  }

  function deleteVacancy(id: string) {
    try {
      const records = readSubmissions();
      if (!records.some(item => item.id === id && item.kind === 'vacancy')) return;
      const deleted: string[] = JSON.parse(localStorage.getItem(deletedVacanciesKey) ?? '[]');
      localStorage.setItem(deletedVacanciesKey, JSON.stringify([...deleted, id]));
      setSubmissions(records.filter(item => item.id !== id));
      setSaveError('');
      router.push('/vacancies');
    } catch {
      setSaveError('Не удалось удалить вакансию. Попробуйте ещё раз.');
    }
  }

  function requestRequirements() {
    const saved = activeRequest?.recipients ?? [];
    setRecipientNames(saved.filter(value => !value.includes('@')));
    setEmailText(saved.filter(value => value.includes('@')).join(', '));
    setSaveError('');
    setBriefOpen(true);
  }

  const priorRequest = activeRequest?.kind === 'requirements' ? activeRequest : undefined;
  const recipientUnit = demoStaff.find(team => team.id === priorRequest?.request.moduleId) ?? unit;
  const recipientNodes = staffNodes(recipientUnit.lead);
  const recipientSlot = priorRequest ? recipientNodes.find(node => 'slotId' in node && node.slotId === priorRequest.request.slotId) : slot;
  const reviewLabel = priorRequest?.review === 'clarify' ? 'Зафиксировать ответ ЛПР' : 'Отправить на дозаполнение';
  const canImportDocx = !priorRequest || Boolean(priorRequest.docxImport) || recruitmentStatus(priorRequest) === 'Требования запрошены';
  const reviewButton = priorRequest && !canImportDocx && priorRequest.review !== 'clarify' && <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" onClick={() => {
    setSaveError('');
    setReviewOpen(true);
  }}>{reviewLabel}</Button>;
  function reviewRequirements(action: 'clarify' | 'answer', message = '') {
    if (!priorRequest) return;
    try {
      const records = readSubmissions();
      const item = records.find(record => record.id === priorRequest.id);
      if (!item || (action === 'answer') !== (item.review === 'clarify')) return;
      if (!message.trim()) { setSaveError('Введите текст сообщения.'); return; }
      const questions = [...(item.questions ?? [])];
      if (action === 'clarify') questions.push({ question: message.trim() });
      if (action === 'answer') questions[questions.length - 1] = { ...questions[questions.length - 1], answer: message.trim() };
      const updated: Submission = { ...item, questions, statusAt: new Date().toISOString(), review: action === 'clarify' ? 'clarify' : 'received' };
      const next = records.map(record => record.id === item.id ? updated : record);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSubmissions(next);
      setSaveError('');
      setReviewOpen(false);
    } catch { setSaveError('Не удалось сохранить решение. Попробуйте ещё раз.'); }
  }

  function resetDocx() {
    docxRead.current++;
    setImportingDocx(false);
    setDocxData(null);
    setDocxSelection(docxFields);
    setDocxError('');
  }

  async function previewDocx(file: File) {
    const read = ++docxRead.current;
    setImportingDocx(true);
    setDocxData(null);
    setDocxError('');
    try {
      const data = await parseRequestDocx(file);
      if (read === docxRead.current) setDocxData(data);
    } catch (error) {
      if (read === docxRead.current) setDocxError(error instanceof Error && !(error instanceof RangeError) ? error.message : 'Не удалось прочитать DOCX.');
    } finally {
      if (read === docxRead.current) setImportingDocx(false);
    }
  }

  function importedDocxFields(previous?: Submission['request']): RequestParameters & { position: string } {
    const { headcount, ...fields } = Object.fromEntries(docxSelection.map(key => [key, docxData?.[key]]).filter(([, value]) => value));
    return {
      ...previous,
      ...fields,
      position: fields.position ?? previous?.position ?? slot?.title ?? '',
      ...(headcount && Number.parseInt(headcount, 10) > 1 && {
        hrComment: [previous?.hrComment, 'Количество в исходном ТЗ — ' + headcount].filter(Boolean).join('\n'),
      }),
    };
  }

  const replacedDocx = priorRequest?.docxImport ? priorRequest : undefined;
  const nextDocxFields = docxData ? importedDocxFields(replacedDocx?.docxImport?.previousRequest) : undefined;
  const docxChanges = replacedDocx && nextDocxFields && [
    { key: 'position', label: 'Должность' }, ...parameterGroups.flatMap(group => [...group.fields]),
  ].flatMap(({ key, label }) => {
    const field = key as ParameterKey | 'position';
    const before = replacedDocx.request[field];
    const after = nextDocxFields[field];
    return (before ?? '') === (after ?? '') ? [] : [{ key, label, before, after }];
  });

  function importRequest() {
    if (!slot || !docxData || !docxSelection.some(key => docxData[key])) return;
    const slotId = slot.slotId;
    try {
      const records = readSubmissions();
      if (records.some(item => item.kind === 'vacancy' && item.request.slotId === slotId)) {
        throw new Error('На эту клетку уже создана вакансия.');
      }
      const existing = records.find(item => item.kind === 'requirements' && item.request.slotId === slotId);
      if (existing && !existing.docxImport && recruitmentStatus(existing) !== 'Требования запрошены') {
        throw new Error('ТЗ от ЛПР можно только отправить на дозаполнение.');
      }
      const previousRequest = existing?.docxImport ? existing.docxImport.previousRequest : existing?.request;
      const now = new Date().toISOString();
      const imported: Submission = {
        id: crypto.randomUUID(),
        createdAt: now,
        ...existing,
        docxImport: existing?.docxImport ?? { previousRequest, previousStatusAt: existing?.statusAt },
        kind: 'requirements',
        review: 'received',
        statusAt: now,
        staffTitle: slot.title,
        request: {
          ...importedDocxFields(previousRequest),
          team: unit.name,
          moduleId: unit.id,
          slotId,
          headcount: '1',
        },
      };
      const next = [imported, ...records.filter(item => item.id !== imported.id)];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSubmissions(next);
      setDocxOpen(false);
    } catch (error) {
      setDocxError(error instanceof Error && !(error instanceof RangeError) ? error.message : 'Не удалось импортировать DOCX.');

    }
  }

  function clearDocx() {
    if (!priorRequest?.docxImport) return;
    try {
      const records = readSubmissions();
      const current = records.find(item => item.id === priorRequest.id);
      if (!current?.docxImport || records.some(item => item.kind === 'vacancy' &&
        (item.sourceRequestId === current.id || item.request.slotId === current.request.slotId))) {
        throw new Error('Загруженное ТЗ уже недоступно для очистки.');
      }
      const { previousRequest, previousStatusAt } = current.docxImport;
      const next = records.flatMap(item => item.id !== current.id ? [item] :
        previousRequest ? [{ ...item, request: previousRequest, statusAt: previousStatusAt, docxImport: undefined, review: undefined }] : []);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSubmissions(next);
      setSaveError('');
      if (view === 'list' && !previousRequest) closeInspector();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Не удалось очистить ТЗ.');
    }
  }

  function saveAction(kind: RecruitmentAction, recipients?: string[]) {
    try {
      const previous = readSubmissions();
      if (kind === 'vacancy' && vacancyContext?.editId) {
        const current = previous.find(item => item.id === vacancyContext.editId && item.kind === 'vacancy');
        const position = parameters.vacancyName?.trim();
        if (!current || !position) {
          setSaveError(current ? 'Введите название вакансии.' : 'Вакансия больше недоступна.');
          return;
        }
        if (!vacancyFunnelId) { setSaveError('Выберите воронку кандидата.'); return; }
        const fields = Object.fromEntries(fieldKeys.map(key => [key, parameters[key]?.trim()]));
        const next = previous.map(item => item.id === current.id
          ? { ...item, funnelId: vacancyFunnelId, request: { ...item.request, ...fields, position } } : item);
        localStorage.setItem(storageKey, JSON.stringify(next));
        setSubmissions(next);
        cancelVacancy();
        return;
      }
      if (kind === 'requirements' && priorRequest && recipients) {
        const original = previous.find(item => item.id === priorRequest.id);
        if (!original) { setSaveError('Запрос больше недоступен.'); return; }
        const history = original.deliveries ?? (original.recipients?.length ? [{ at: original.createdAt, recipients: original.recipients }] : []);
        const next = previous.map(item => item.id === original.id
          ? { ...original, recipients, deliveries: [...history, { at: new Date().toISOString(), recipients }] }
          : item);
        localStorage.setItem(storageKey, JSON.stringify(next));
        setSubmissions(next);
        setBriefOpen(false);
        setSaveError('');
        revealInspector();
        return;
      }
      const fromVacancies = kind === 'vacancy' && vacancyContext;
      if (kind === 'vacancy' && !vacancyFunnelId) { setSaveError('Выберите воронку кандидата.'); return; }
      const placementPlatform = kind === 'vacancy' && !vacancyContext?.editId && placementChannel
        ? publicationPlatforms.find(item => item.channel === placementChannel) : undefined;
      const placementCityList = placementPlatform ? cities(placementCities ?? parameters.city ?? '') : [];
      if (kind === 'vacancy' && !vacancyContext?.editId && placementChannel) {
        if (!placementPlatform || !isProfileLinked(placementPlatform.id)) {
          setSaveError('Для размещения выберите площадку с привязанным профилем.');
          return;
        }
        if (!placementCityList.length) { setSaveError('Укажите хотя бы один город.'); return; }
      }
      if (!fromVacancies && !slot) return;
      const targetSlotId = fromVacancies ? vacancySlotId : slot?.slotId;
      const targetUnit = fromVacancies ? vacancyUnit : unit;
      if (kind === 'vacancy' && targetSlotId && !staffNodes(targetUnit.lead).some(node => 'slotId' in node && node.slotId === targetSlotId)) {
        setSaveError('Для создания вакансии выберите свободную штатную клетку.');
        return;
      }
      if (previous.some(item =>
        (targetSlotId && item.request.slotId === targetSlotId && (kind === 'requirements' || item.kind === 'vacancy')) ||
        (kind === 'vacancy' && item.kind === 'vacancy' && brief && item.sourceRequestId === brief.id))) {
        if (kind === 'vacancy') {
          setSaveError('На эту штатную клетку уже создана вакансия.');
          return;
        }
        setBriefOpen(false);
        setSubmissions(previous);
        setEditingVacancy(false);
        setSaveError('');
        return;
      }
      const submission: Submission = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        kind,
        recipients,
        deliveries: recipients ? [{ at: new Date().toISOString(), recipients }] : undefined,
        staffTitle: kind === 'vacancy' ? vacancyStaffTitle : slot?.title,
        ...(kind === 'vacancy' && { sourceRequestId: brief?.id, sourceVacancyId: templateId || undefined, funnelId: vacancyFunnelId }),
        request: {
          ...(kind === 'vacancy'
            ? Object.fromEntries(Object.entries(parameters).map(([key, value]) => [key, value.trim()]))
            : {}),
          moduleId: targetUnit.id,
          team: targetUnit.name,
          position: kind === 'vacancy' ? parameters.vacancyName?.trim() || vacancyStaffTitle || 'Вакансия' : slot!.title,
          headcount: '1',
          slotId: targetSlotId,
        },
      };
      if (placementPlatform) {
        const workspaceKey = 'hrm.vacancy-workspace.' + submission.id;
        const saved = JSON.parse(localStorage.getItem(workspaceKey) || '{}');
        const title = submission.request.position;
        const additions = placementCityList.map(city => ({
          id: crypto.randomUUID(), vacancyId: submission.id, channel: placementPlatform.channel, city, title,
        }));
        localStorage.setItem(workspaceKey, JSON.stringify({
          ...saved,
          placements: [...(Array.isArray(saved.placements) ? saved.placements : []), ...additions],
        }));
      }
      const next = [submission, ...previous];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setBriefOpen(false);
      setSubmissions(next);
      setVacancyContext(null);
      if (fromVacancies) router.push('/vacancies/' + submission.id);
      else if (view === 'list' && kind === 'vacancy') router.push('/requests/list/' + submission.id);
      setEditingVacancy(false);
      setSaveError('');
      revealInspector();
    } catch {
      setSaveError('Не удалось сохранить данные в браузере. Попробуйте ещё раз.');
    }
  }


  if (pathname.startsWith(LAB_PROFILE)) return null;

  return (
    <div className="requests-lab">
          {vacanciesOpen || templatesOpen ? <VacancyWorkspace key={vacancyId} vacancyId={vacancyId} onCreate={() => chooseVacancyOrigin()} onEdit={editVacancy} onDelete={deleteVacancy} actionError={saveError}
            vacancies={professionalSubmissions.filter(item => item.kind === 'vacancy')}
            requests={professionalSubmissions.filter(item => item.kind === 'requirements').map(item => ({
              ...item, details: <RequestDetails request={item} />,
            }))}
            description={professionalSubmissions.filter(item => item.kind === 'vacancy' && item.id === vacancyId).map(item => <RequestDetails key={item.id} request={item} />)} /> : <div className="workspace">
          <div className="workspace-heading">
            <h1>Заявки на подбор</h1>
            <div className="view-picker">
              <Segmented
                size={Size.Sm}
                value={view}
                options={[{ label: 'Структура', value: 'structure' }, { label: 'Список', value: 'list' }]}
                onChange={next => setView(next === 'list' ? 'list' : 'structure')}
              />
            </div>
          </div>
          {!loaded ? <p className="workspace-loading" role="status">Загружаем заявки…</p> : (
            <div className="workspace-body" data-view={view}>
              <StaffSummary unit={unit} nodes={nodes} requestsBySlot={requestsBySlot}
                onUnitChange={next => {
                  selectNode(null);
                  setListRequestId(null);
                  setUnit(next);
                  if (pathname.startsWith('/requests/list')) router.push(view === 'list' ? '/requests/list' : '/requests');
                }}
                onSelect={node => {
                  const record = 'slotId' in node && requestsBySlot.get(node.slotId);
                  if (view === 'list' && record) {
                    setListRequestId(record.id);
                    revealInspector();
                  } else {
                    setView('structure');
                    if (pathname.startsWith('/requests/list')) router.push('/requests');
                    selectNode(node, true);
                  }
                }} />
              {view === 'structure' ? (
                <>
                  <section className="staff-chart" aria-label={unit.name}>
                    <div className="staff-chart-toolbar">
                      <div className="staff-search">
                        <SearchAutocomplete aria-label="Поиск по структуре" placeholder="Поиск по имени или должности" value={search} onValueChange={setSearch} />
                        {query && <div className="staff-search-results">
                          {matches.length > 0 ? matches.map(node => (
                            <ListItem key={staffKey(node)} size={Size.Xs}
                              title={'name' in node ? node.name : node.title}
                              suffix={'name' in node ? node.title : 'Штатная клетка'}
                              onClick={() => selectNode(node, true)} />
                          )) : <p>Совпадений нет</p>}
                        </div>}
                      </div>
                    </div>
                    <div className="staff-chart-scroll" ref={chartViewport} tabIndex={0} aria-label="Дерево штатной структуры">
                      <div className="staff-board" style={{ width: chartLayout.width * scale, height: chartLayout.height * scale }}>
                        <div className="staff-board-layer" style={{ width: chartLayout.width, height: chartLayout.height, transform: `scale(${scale})` }}>
                          <div aria-hidden="true">{chartLayout.lines.map(({ x, y, width, height }, index) => (
                            <span className="staff-chart-line" key={index} style={{ left: x, top: y, width, height }} />
                          ))}</div>
                          <ul className="staff-tree" aria-label="Структура подчинения">
                            {chartLayout.cards.map(card => (
                              <StaffCard key={staffKey(card.node)} card={card} previewState={previewState}
                                request={'slotId' in card.node ? requestsBySlot.get(card.node.slotId) : undefined}
                                selected={card.node === selected} onSelect={selectNode} />
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                    <div className="staff-chart-controls">
                      <div className="staff-legend" aria-label="Состояния штатных клеток">
                        {Object.entries(staffStates).map(([state, label]) => (
                          <button key={state} type="button"
                            onMouseEnter={() => setPreviewState(state)} onMouseLeave={() => setPreviewState(null)}
                            onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setPreviewState(state); }}
                            onBlur={() => setPreviewState(null)}>
                            <i aria-hidden="true" className={`legend-${state}`} />{label}
                          </button>
                        ))}
                      </div>
                      <div className="staff-zoom" role="group" aria-label="Масштаб дерева">
                        <IconButton icon={Minus} type="flat" color={Color.Inverse} size={Size.Xs} aria-label="Уменьшить масштаб" disabled={scale <= 0.25} onClick={() => zoomChart(scale - 0.1)} />
                        <output aria-label="Текущий масштаб">{Math.round(scale * 100)}%</output>
                        <IconButton icon={Plus} type="flat" color={Color.Inverse} size={Size.Xs} aria-label="Увеличить масштаб" disabled={scale >= 1.3} onClick={() => zoomChart(scale + 0.1)} />
                        <Button type={Type.Flat} color={Color.Secondary} size={Size.Xs} iconLeft={Maximize2} onClick={fitChart}>Вся схема</Button>
                      </div>
                    </div>
                  </section>
                </>
              ) : (
                <div className="request-list-area">
                  {submissions.length > 0 ? (
                    <div className="requests-table-wrap">
                      <table className="requests-table" aria-label="Мои заявки">
                        <thead><tr><th scope="col">Должность</th><th scope="col">Отдел / модуль</th><th scope="col">Статус и дата</th></tr></thead>
                        <tbody>{submissions.map(item => (
                          <tr key={item.id} data-selected={listRequestId === item.id} onClick={event => {
                            inspectorTrigger.current = event.currentTarget.querySelector('button');
                            setListRequestId(item.id);
                            revealInspector();
                          }}>
                            <td><Button type={Type.Flat} color={Color.Secondary} size={Size.Xs} aria-pressed={listRequestId === item.id} onClick={event => {
                              inspectorTrigger.current = event.currentTarget;
                              setListRequestId(item.id);
                              revealInspector();
                            }}>{item.request.position}</Button></td>
                            <td>{item.request.team}</td>
                            <td><div className="request-row-status"><span className="request-status" data-kind={item.kind} data-review={item.review}>{recruitmentStatus(item)}</span><StatusDate item={item}/></div></td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="empty-state">
                      <span className="empty-icon" aria-hidden="true"><FilePlus2 size={24} /></span>
                      <h2>Список пока пуст</h2>
                      <p>Выберите свободную клетку в структуре, чтобы запросить требования или создать вакансию.</p>
                    </div>
                  )}
                </div>
              )}
              {showInspector && (
                <InspectorPanel className={view === 'list' ? 'list-request-dialog' : 'staff-inspector'}
                  ref={element => { inspector.current = element; }}
                  onCancel={event => { event.preventDefault(); closeInspector(); }} tabIndex={-1} aria-labelledby="inspector-title"
                  onKeyDown={event => {
                    if (view === 'structure' && event.key === 'Escape') closeInspector();
                  }}>
                  <header className="inspector-header">
                    <h2 id="inspector-title">{activeRequest
                      ? recruitmentTitle(activeRequest) : slot ? 'Свободная клетка' : 'Сотрудник'}</h2>
                    <IconButton icon={X} type="ghost" color={Color.Inverse} size={Size.Xs} aria-label="Закрыть карточку" onClick={closeInspector} />
                  </header>
                  <div className="inspector-body" key={activeRequest?.id ?? selected?.title}>
                    {activeRequest ? <RequestDetails request={activeRequest} /> : slot ? (
                      <>
                        <div className="inspector-identity">
                          <span className="inspector-avatar is-vacant" aria-hidden="true"><Plus size={22} /></span>
                          <div><h3>{slot.title}</h3><p>{unit.name}</p></div>
                        </div>
                        <dl className="inspector-facts">
                          <div><dt>Штатная клетка</dt><dd>Свободна</dd></div>
                        </dl>

                      </>
                    ) : member && (
                      <>
                        <div className="inspector-identity">
                          <span className="inspector-avatar" aria-hidden="true">{initials(member.name)}</span>
                          <div><h3>{member.name}</h3><p>{member.title}</p></div>
                        </div>
                        <dl className="inspector-facts">
                          <div><dt>Подразделение</dt><dd>{unit.name}</dd></div>
                          <div><dt>Штатная клетка</dt><dd>Заполнена</dd></div>
                        </dl>
                        {member.reports?.length ? (
                          <section className="inspector-detail-group">
                            <h4>Прямое подчинение</h4>
                            <div className="inspector-reports">{member.reports.map(node => (
                              <ListItem key={staffKey(node)} size={Size.Xs} onClick={() => selectNode(node)}
                                title={'name' in node ? node.name : node.title}
                                suffix={'name' in node ? node.title : 'Штатная клетка'} />
                            ))}</div>
                          </section>
                        ) : null}
                      </>
                    )}

                  </div>
                  {activeRequest?.kind === 'vacancy' && <footer className="inspector-footer"><Button asChild type={Type.Fill} color={Color.Brand} size={Size.Sm} className="w-full"><a href={'/vacancies/' + activeRequest.id}>Открыть вакансию</a></Button></footer>}
                  {!canCreateVacancy && priorRequest && <footer className="inspector-footer">{reviewButton}
                    {slotRecord?.kind === 'vacancy' && <Button asChild type={Type.Fill} color={Color.Brand} size={Size.Sm} className="w-full"><a href={'/vacancies/' + slotRecord.id}>Открыть вакансию</a></Button>}
                    {recruitmentStatus(priorRequest) === 'Требования запрошены' && <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" onClick={requestRequirements}>Дослать запрос</Button>}</footer>}
                  {canCreateVacancy && (
                    <footer className="inspector-footer">
                      {saveError && <p className="request-field-error" role="alert">{saveError}</p>}
                      {canImportDocx && <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" onClick={() => {
                        resetDocx();
                        setDocxOpen(true);
                      }}>{priorRequest?.docxImport ? 'Заменить DOCX' : 'Загрузить ТЗ из DOCX'}</Button>}
                      {priorRequest?.docxImport && <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" onClick={clearDocx}>Очистить загруженное ТЗ</Button>}
                      {reviewButton}
                      {(!activeRequest || (priorRequest && recruitmentStatus(priorRequest) === 'Требования запрошены')) && (
                            <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" onClick={requestRequirements}>{priorRequest ? 'Дослать запрос' : 'Запросить требования'}</Button>
                          )}
                          <Button type={Type.Fill} color={Color.Brand} size={Size.Sm} className="w-full" iconLeft={Plus} onClick={() => chooseVacancyOrigin(slot?.slotId)}>Создать вакансию</Button>
                    </footer>
                  )}
                </InspectorPanel>
              )}
            </div>
          )}
          </div>}
      {priorRequest && <Modal open={reviewOpen} size={Size.Sm} title={reviewLabel} subtitle={`${priorRequest.request.position}${priorRequest.requester ? ' · ' + priorRequest.requester : ''}`} onOpenChange={open => { if (!open) setReviewOpen(false); }} bottomSlot={<div className="lab-create-actions">{saveError && <p role="alert">{saveError}</p>}<Button htmlType="submit" form="review-form" type={Type.Fill} color={Color.Brand} size={Size.Sm}>{priorRequest.review === 'clarify' ? 'Сохранить ответ' : 'Отправить вопрос'}</Button></div>}>
        <form id="review-form" onSubmit={event => { event.preventDefault();
          reviewRequirements(priorRequest.review === 'clarify' ? 'answer' : 'clarify', String(new FormData(event.currentTarget).get('message') ?? ''));
        }}>
          <TextArea key={priorRequest.review} name="message" required size={Size.Sm} label={priorRequest.review === 'clarify' ? 'Ответ заказчика' : 'Что нужно уточнить или дополнить?'} />
        </form>
      </Modal>}
      <Modal open={briefOpen && Boolean(slot || priorRequest)} size={Size.Sm} title={priorRequest ? 'Дослать запрос требований' : 'Запросить требования'} subtitle={`${priorRequest?.request.team ?? unit.name} · ${priorRequest?.request.position ?? slot?.title ?? ''}`} onOpenChange={open => { if (!open) setBriefOpen(false); }} bottomSlot={<div className="lab-create-actions">{saveError && <p role="alert">{saveError}</p>}<Button htmlType="submit" form="brief-form" type={Type.Fill} color={Color.Brand} size={Size.Sm}>{priorRequest ? 'Дослать выбранным' : 'Запросить требования'}</Button></div>}>
        <form id="brief-form" onSubmit={event => {
          event.preventDefault();
          const emails = emailText.trim().split(/[;,\s]+/).filter(Boolean).map(email => email.toLowerCase());
          if (emails.some(email => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) {
            setSaveError('Проверьте адреса электронной почты.');
            return;
          }
          const recipients = [...new Set([...recipientNames, ...emails])];
          if (!recipients.length) { setSaveError('Выберите сотрудника или укажите адрес почты.'); return; }
          saveAction('requirements', recipients);
        }}>
          <div className="kit-form">
            <fieldset className="recipient-choices"><legend>Получатели запроса</legend>
              {recipientNodes.filter((node): node is StaffMember => 'name' in node && ['Ведущий специалист', 'Главный специалист', 'Руководитель проекта'].includes(node.title) && (!recipientSlot || staffNodes(node).includes(recipientSlot))).map(person =>
                <CheckBox key={person.name} size={Size.Sm} label={person.name} hint={person.title} checked={recipientNames.includes(person.name)}
                  onChange={() => setRecipientNames(current => current.includes(person.name) ? current.filter(name => name !== person.name) : [...current, person.name])} />)}
            </fieldset>
            <Input label="Дополнительные адреса электронной почты" size={Size.Sm} clearable={false} value={emailText} placeholder="name@company.ru, hr@company.ru" onChange={event => setEmailText(event.target.value)} />
          </div>
        </form>
      </Modal>
      <Modal open={docxOpen} size={Size.Sm} title={replacedDocx ? 'Заменить ТЗ из DOCX' : 'Импорт ТЗ из DOCX'} onOpenChange={open => { if (!open) { setDocxOpen(false); resetDocx(); } }} bottomSlot={<div className="lab-create-actions"><Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} onClick={() => setDocxOpen(false)}>Отмена</Button><Button type={Type.Fill} color={Color.Brand} size={Size.Sm} disabled={!docxData || !docxSelection.some(key => docxData[key])} onClick={importRequest}>{replacedDocx ? 'Заменить ТЗ' : 'Добавить'}</Button></div>}>
        <div className="kit-form">
          <InputFiles label="Файл DOCX" accept=".docx" maxFiles={1} onChange={files => { const file = files?.[0]; if (file) void previewDocx(file); }} />
          {importingDocx && <p role="status">Читаем DOCX…</p>}
          {docxError && <p role="alert">{docxError}</p>}
          <fieldset className="docx-fields">
            <legend>Поля для добавления</legend>
            {docxFields.filter(key => !docxData || docxData[key]).map(key => (
              <CheckBox key={key} size={Size.Sm} checked={docxSelection.includes(key)} onChange={event => {
                setDocxSelection(current => event.target.checked ? [...current, key] : current.filter(field => field !== key));
              }} label={`${key === 'position' ? 'Должность' : key === 'headcount' ? 'Количество в исходном ТЗ' : parameterGroups.flatMap(group => [...group.fields]).find(field => field.key === key)?.label ?? key}${docxData?.[key] ? ' · ' + docxData[key] : ''}`} />
            ))}
          </fieldset>
          {docxChanges && <section className="docx-fields" aria-label="Изменения в ТЗ">
            <h3>После замены</h3>
            {docxChanges.length ? <ul>{docxChanges.map(({ key, label, before, after }) =>
              <li key={key}><strong>{label}</strong> · {after ? before ? 'Заменится' : 'Добавится' : 'Очистится'}</li>
            )}</ul> : <p>Поля ТЗ останутся прежними.</p>}
          </section>}
        </div>
      </Modal>
      <Modal open={originOpen} withBodyPadding size={Size.Sm} title="Создать вакансию" onOpenChange={open => { if (!open) setOriginOpen(false); }} bottomSlot={<div className="lab-create-actions"><Button htmlType="submit" form="origin-form" type={Type.Fill} color={Color.Brand} size={Size.Sm} disabled={Boolean(originSlotId && !originCell)}>Продолжить</Button></div>}>
        <form id="origin-form" className="vacancy-form" onSubmit={event => {
          event.preventDefault();
          const source = eligibleRequests.find(item => item.id === originId);
          if (originSlotId && !originCell) return;
          setOriginOpen(false);
          openVacancyForm({ unit: originCell?.team ?? originUnit, slotId: originCell?.node.slotId, source });
        }}>
          <Select label="Свободная штатная клетка" size={Size.Sm} clearable={false} matchTriggerWidth value={originSlotId} placeholder="Без привязки"
            options={[{ value: '', label: 'Без привязки' }, ...freeCells.map(({ team, node, managerName }) => ({ value: node.slotId, label: `${team.name} · ${node.title}${managerName ? ' · руководитель ' + managerName : ''}` }))]}
            onValueChange={value => { setOriginSlotId(typeof value === 'string' ? value : ''); setOriginId(''); }} />
          {!originSlotId && <Select label="Подразделение" size={Size.Sm} clearable={false} matchTriggerWidth value={originUnit.id}
            options={demoStaff.map(item => ({ value: item.id, label: item.name }))}
            onValueChange={value => { const next = demoStaff.find(item => item.id === value); if (next) setOriginUnit(next); }} />}
          {originCell && (eligibleRequests.length ? <Select label="Заявка на подбор" size={Size.Sm} clearable={false} matchTriggerWidth value={originId || 'none'} placeholder="Без заявки"
            options={[{ value: 'none', label: 'Без заявки' }, ...eligibleRequests.map(item => ({ value: item.id, label: `${item.request.position} · ${item.docxImport ? 'Загружено из DOCX' : item.requester ?? item.request.team}` }))]}
            onValueChange={value => setOriginId(typeof value === 'string' && value !== 'none' ? value : '')} /> : <p>Заявки нет</p>)}
        </form>
      </Modal>
      <Modal open={vacancyFormOpen} withBodyPadding size={Size.Md} title={vacancyContext?.editId ? 'Редактирование вакансии' : 'Создание вакансии'} subtitle={`${vacancyUnit.name}${vacancyStaffTitle ? ' · ' + vacancyStaffTitle : ''}`} onOpenChange={open => { if (!open) cancelVacancy(); }} bottomSlot={<div className="lab-create-actions">{saveError && <p role="alert">{saveError}</p>}<Button type={Type.Fill} color={Color.Brand} size={Size.Sm} disabled={!confirmed.every(Boolean) || !vacancyFunnelId} onClick={() => saveAction('vacancy')}>{vacancyContext?.editId ? 'Сохранить изменения' : 'Создать вакансию'}</Button></div>}>
        <div className="vacancy-form">
        <section className="vacancy-form-block">
          <h3>Движение кандидата</h3>
          <Select label="Воронка кандидата" size={Size.Sm} clearable={false} matchTriggerWidth value={vacancyFunnelId} placeholder="Выберите воронку" options={funnelOptions} onValueChange={value => setVacancyFunnelId(typeof value === 'string' ? value : '')} />
        </section>
        {!vacancyContext?.editId && <section className="vacancy-form-block">
          <h3>Откуда заполнить</h3>
          {brief && <details><summary>{brief.docxImport ? 'ТЗ из DOCX' : 'Требования ЛПР · ' + (brief.requester ?? 'получены')}</summary>
            <dl>{parameterGroups.flatMap(group => group.fields.filter(f => brief.request[f.key]).map(f =>
              <div key={f.key}><dt>{f.label}</dt><dd>{brief.request[f.key]}</dd></div>))}</dl>
          </details>}
          <Select label={`Размещённая вакансия${vacancyStaffTitle ? ' · ' + vacancyStaffTitle : ''}`} size={Size.Sm} clearable={false} matchTriggerWidth disabled={!suggestions.length} value={templateId}
            placeholder={suggestions.length ? 'Выбрать для заполнения' : 'Нет похожих размещённых вакансий'}
            options={suggestions.map(item => ({ value: item.id, label: `${item.request.position} · ${dateFormat.format(new Date(item.createdAt))}` }))}
            onValueChange={value => chooseTemplate(typeof value === 'string' ? value : '')} />
        </section>}
        <form className="vacancy-form" onSubmit={event => {
          event.preventDefault();
          if (vacancyStep >= 0) {
            setConfirmed(current => current.map((value, i) => i === vacancyStep || value));
            setVacancyStep(vacancyStep === 0 && !confirmed[1] ? 1 : -1);
          } else if (confirmed.every(Boolean)) {
            saveAction('vacancy');
          }
        }}>
          <div className="vacancy-ledger" ref={ledgerRoot}>
            {['О вакансии', 'Условия найма'].map((title, index) => (
              <section className="vacancy-form-block" key={title}>
                <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} className="w-full" data-section={index} aria-expanded={vacancyStep === index}
                  aria-controls={`vacancy-section-${index}`} iconRight={ChevronDown} onClick={() => setVacancyStep(vacancyStep === index ? -1 : index)}>
                  {confirmed[index] ? '✓ ' : `${index + 1}. `}{title}
                </Button>
                <div id={`vacancy-section-${index}`} hidden={vacancyStep !== index} className="ledger-fields vacancy-form-fields">
                  {(index === 0 ? parameterGroups.slice(0, 2) : parameterGroups.slice(2)).map(group => (
                    <fieldset className="parameter-group" disabled={vacancyStep !== index} key={group.title}>
                      <legend hidden={group.title === 'Основная информация'}>{group.title}</legend>
                      <div className="parameter-fields">{group.fields.map(field => {
                        if (field.key === 'salary' && !activeRequest?.request.salary) return null;
                        const value = parameters[field.key] ?? '';
                        const update = (next: string) => {
                          editedFields.current.add(field.key);
                          setParameters(current => ({ ...current, [field.key]: next }));
                          setConfirmed(current => current.map((saved, i) => i === index ? false : saved));
                        };
                        const hint = !editedFields.current.has(field.key) ? (brief?.request[field.key] ? 'Из требований ЛПР' : template?.request[field.key] && !activeRequest?.request[field.key] ? 'Из вакансии' : undefined) : undefined;
                        if (field.key === 'city') return <CityPicker key={field.key} value={value} onChange={update} />;
                        if ('options' in field) return <Select key={field.key} label={field.label} hint={hint} size={Size.Sm} clearable={false} matchTriggerWidth value={value} placeholder="Выберите"
                          options={field.options.map(option => ({ value: option, label: option }))} onValueChange={next => update(typeof next === 'string' ? next : '')} />;
                        if ('multiline' in field) return <TextArea key={field.key} label={field.label} hint={hint} size={Size.Sm} value={value} onChange={event => update(event.target.value)} />;
                        if (field.key === 'salaryFrom' || field.key === 'salaryTo') return <InputNumber key={field.key} label={field.label} hint={hint} size={Size.Sm} clearable={false} value={value ? Number(value) : undefined}
                          min={field.key === 'salaryTo' ? Number(parameters.salaryFrom || 0) : 0} max={field.key === 'salaryFrom' && parameters.salaryTo ? Number(parameters.salaryTo) : undefined}
                          onChange={next => update(next === undefined ? '' : String(next))} />;
                        return <Input key={field.key} label={field.label} hint={hint} size={Size.Sm} clearable={false} required={field.key === 'vacancyName'} value={value} onChange={event => update(event.target.value)} />;
                      })}</div>
                    </fieldset>
                  ))}
                  {vacancyStep === index && <Button htmlType="submit" type={Type.Flat} color={Color.Secondary} size={Size.Sm}>{index === 0 ? 'Сохранить и продолжить' : 'Сохранить раздел'}</Button>}
                </div>
              </section>
            ))}
          </div>
        </form>
        {!vacancyContext?.editId && <section className="vacancy-form-block">
          <h3>Размещение</h3>
          <Select label="Площадка" hint="Без площадки вакансия создаётся без публикации" size={Size.Sm} clearable matchTriggerWidth
            value={placementChannel || null} placeholder="Без размещения"
            options={publicationPlatforms.map(platform => ({
              value: platform.channel,
              label: platform.channel + (linkedProfiles[platform.id] ? ' · Профиль привязан' : ' · Профиль не привязан'),
              disabled: !linkedProfiles[platform.id],
            }))}
            onValueChange={value => setPlacementChannel(typeof value === 'string' ? value : '')} />
          {!(linkedProfiles.hh || linkedProfiles.avito) && <p>Для размещения привяжите профиль в <a href="/profile">настройках профиля</a>.</p>}
          <Input label="Города размещения" size={Size.Sm} clearable={false} value={placementCities ?? parameters.city ?? ''}
            placeholder="Елабуга, Набережные Челны" onChange={event => setPlacementCities(event.target.value)} />
        </section>}
        </div>
      </Modal>
    </div>
  );
}
