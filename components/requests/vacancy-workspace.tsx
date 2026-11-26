'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Briefcase, ChevronDown, ChevronRight, ChevronUp, MapPin, Plus, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import {
  Button, ButtonDrop, Card, Color, Input, InputFiles, Modal, Select, Size, TabsOverflow, TextArea, Type,
} from '@games-alabuga/ui-kit-dev-redesign';

import { parseResume } from '@/lib/requests/parse-resume';
import { extraResponses, demoStages } from '@/lib/requests/demo-responses';
import { cities, examplePlacements, placementExternalLink, publicationPlatforms, readSavedPlacements } from '@/lib/requests/placements';
import { defaultMessageTemplates, messageTemplatesKey, readMessageTemplates, type MessageTemplate } from '@/lib/requests/message-templates';
import Link from 'next/link';
import { LAB_LEADS, LAB_PROFILE, LAB_VACANCIES, vacancyHref } from '@/components/design-lab/navigation';

import { isProfileLinked, useLinkedProfiles } from '@/lib/hrm/linked-profile';

const responses = [
  ...extraResponses,
  { id: 'morozova', placementId: 'upi-elabuga-01', name: 'Дарья Морозова', role: 'Помощник экономиста', city: 'Елабуга', experience: '1 год 4 месяца', salary: '65 000 ₽', date: '23 ноября', time: '10:42', skills: ['Excel', 'Отчётность', '1С'], history: 'Июль 2025 — ноябрь 2026 · Помощник экономиста. Сверяла данные по сменам и собирала ежемесячный отчёт в Excel.', letter: 'Работала со сменной отчётностью на производстве. Готова показать пример сводной таблицы на собеседовании.' },
  { id: 'karimov', placementId: 'upi-chelny-02', name: 'Тимур Каримов', role: 'Оператор учёта', city: 'Набережные Челны', experience: '2 года', salary: '70 000 ₽', date: '22 ноября', time: '16:15', skills: ['Excel', 'Первичная документация'], history: 'Ноябрь 2024 — ноябрь 2026 · Оператор учёта на складе. Проверял накладные и разбирал расхождения при инвентаризациях.', letter: '' },
  { id: 'smirnova', placementId: 'upi-chelny-02', name: 'Анна Смирнова', role: 'Стажёр отдела планирования', city: 'Елабуга', experience: '6 месяцев', salary: '60 000 ₽', date: '21 ноября', time: '09:18', skills: ['Сводные таблицы', 'Планирование'], history: 'Май — октябрь 2026 · Стажёр отдела планирования. Обновляла план выпуска и готовила материалы к еженедельным встречам.', letter: 'Хочу продолжить работу с производственными данными после стажировки.' },
];
type StageTemplate = { id: string; name: string; stages: string[] };
const defaultTemplates: StageTemplate[] = [
  { id: 'basic', name: 'Базовый подбор', stages: ['Новый', 'На рассмотрении', 'Интервью', 'Оффер', 'Отказ'] },
  { id: 'assessment', name: 'Подбор с тестовым', stages: ['Новый', 'На рассмотрении', 'Тестовое задание', 'Интервью', 'Оффер', 'Отказ'] },
];
const templatesKey = 'hrm.stage-templates.v1';

const messageFields = {
  candidate_name: 'Имя кандидата',
  candidate_full_name: 'Полное имя кандидата',
  candidate_city: 'Город кандидата',
  candidate_role: 'Должность из резюме',
  candidate_experience: 'Опыт работы',
  candidate_salary: 'Желаемый доход',
  candidate_skills: 'Навыки из резюме',
  vacancy_title: 'Название вакансии',
  work_address: 'Адрес работы',
  placement_city: 'Город размещения',
} as const;
type MessageField = keyof typeof messageFields;

type Vacancy = { id: string; createdAt: string; sourceRequestId?: string; request: { position: string; team: string; city?: string; location?: string; moduleId?: string; slotId?: string } };
type RecruitmentRequest = Vacancy & { details: ReactNode };
type ResumeDraft = { name: string; role: string; city: string; email: string; phone: string; history: string };
type SourcedCandidate = (typeof responses)[number] & { email: string; phone: string; fileName: string };
const emptyResume: ResumeDraft = { name: '', role: '', city: '', email: '', phone: '', history: '' };

type Settings = {
  sourcedCandidates?: SourcedCandidate[];
  placements?: typeof examplePlacements;
  requestId?: string;
  stages?: string[];
  stageTemplateName?: string;
  candidateStages?: Record<string, string>;
  messageDrafts?: Record<string, string>;
  messages?: Record<string, string[]>;
};

export function VacancyWorkspace({ vacancies, vacancyId, description, requests, onCreate, onEdit, onDelete, actionError }: {
  vacancies: Vacancy[]; vacancyId: string; description: ReactNode; requests: RecruitmentRequest[]; onCreate: () => void; onEdit: (id: string) => void; onDelete: (id: string) => void; actionError: string;
}) {
  const [personId, setPersonId] = useState('');
  const [filter, setFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [resumeOpen, setResumeOpen] = useState(false);
  const resumeRevision = useRef(0);
  const [resumeDraft, setResumeDraft] = useState(emptyResume);
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState('');

  function resetResume() {
    resumeRevision.current++;
    setResumeDraft(emptyResume);
    setResumeFileName('');
    setResumeLoading(false);
    setResumeError('');
  }

  async function readResume(file: File) {
    resetResume();
    const revision = resumeRevision.current;
    setResumeLoading(true);
    try {
      const { name, role, city, email, phone, history } = await parseResume(file);
      if (revision !== resumeRevision.current) return;
      setResumeDraft({ name, role, city, email, phone, history });
      setResumeFileName(file.name);
    } catch (error) {
      if (revision === resumeRevision.current) setResumeError(error instanceof Error ? error.message : 'Не удалось прочитать резюме.');
    } finally {
      if (revision === resumeRevision.current) setResumeLoading(false);
    }
  }

  const [publishing, setPublishing] = useState(false);
  const linked = useLinkedProfiles();
  const [selectedChannel, setChannel] = useState('');
  const selectedPlatform = publicationPlatforms.find(platform => platform.channel === selectedChannel && linked[platform.id]);
  const channel = selectedPlatform?.channel;
  const hasLinkedProfile = linked.hh || linked.avito;
  const [publicationCities, setPublicationCities] = useState('');
  const [tab, setTab] = useState('Заявка');
  const [settings, setSettings] = useState<Settings>({});
  const [draft, setDraft] = useState<string[]>(defaultTemplates[0].stages);
  const [candidateTab, setCandidateTab] = useState('Резюме');
  const [stageTransfers, setStageTransfers] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState(defaultTemplates);
  const [templateId, setTemplateId] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [templateSaved, setTemplateSaved] = useState(false);
  const [messageTemplates, setMessageTemplates] = useState(defaultMessageTemplates);
  const templateText = useRef<HTMLTextAreaElement>(null);
  const [messageDraft, setMessageDraft] = useState<MessageTemplate>({ id: '', name: '', text: '' });
  const [messageEditorOpen, setMessageEditorOpen] = useState(false);

  useEffect(() => {
    try {
      setMessageTemplates(readMessageTemplates());
    } catch { setError('Не удалось загрузить шаблоны сообщений.'); }
  }, []);

  function openMessageTemplate(template: MessageTemplate) {
    setMessageDraft(template);
    setError('');
    setMessageEditorOpen(true);
  }

  function saveMessageTemplate() {
    const name = messageDraft.name.trim();
    const text = messageDraft.text.trim();
    if (!name || !text) { setError('Заполните название и текст сообщения.'); return; }
    if (messageTemplates.some(item => item.id !== messageDraft.id && item.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
      setError('Шаблон с таким названием уже существует.');
      return;
    }
    const updated = { id: messageDraft.id || crypto.randomUUID(), name, text };
    const next = messageDraft.id ? messageTemplates.map(item => item.id === updated.id ? updated : item) : [...messageTemplates, updated];
    try {
      localStorage.setItem(messageTemplatesKey, JSON.stringify(next));
      setMessageTemplates(next);
      setMessageEditorOpen(false);
      setError('');
    } catch { setError('Не удалось сохранить шаблон сообщения.'); }
  }

  const managingTemplates = vacancyId === 'templates';

  useEffect(() => {
    try {
      const saved = localStorage.getItem(templatesKey);
      if (saved) setTemplates(JSON.parse(saved));
    } catch { setError('Не удалось загрузить шаблоны.'); }
  }, []);

  const storageKey = 'hrm.vacancy-workspace.' + vacancyId;
  useEffect(() => {
    if (!vacancyId || vacancyId === 'templates') return;
    try {
      const saved: Settings = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const legacy = vacancyId === 'example-upi-vacancy'
        ? JSON.parse(localStorage.getItem('hrm.demo-response-stages.v1') || '{}') : {};
      setSettings({ candidateStages: legacy, ...saved });
      setDraft(saved.stages ?? defaultTemplates[0].stages);
    } catch { setError('Не удалось загрузить настройки вакансии.'); }
  }, [storageKey, vacancyId]);

  const vacancy = vacancies.find(item => item.id === vacancyId);
  const candidatesHref = `${LAB_LEADS}?vacancy=${encodeURIComponent(vacancyId)}`;
  const availableRequests = requests.filter(item => vacancy?.request.slotId && item.request.slotId === vacancy.request.slotId);
  const requestId = settings.requestId ?? vacancy?.sourceRequestId ?? '';
  const linkedRequest = availableRequests.find(item => item.id === requestId);
  const stages = settings.stages ?? defaultTemplates[0].stages;
  const placements = [...examplePlacements.filter(item => item.vacancyId === vacancyId), ...(settings.placements ?? [])];
  const placedResponses = [...responses.flatMap(person => {
    const placement = placements.find(item => item.id === person.placementId);
    return placement ? [{ ...person, placement, resume: undefined }] : [];
  }), ...(settings.sourcedCandidates ?? []).map(person => ({ ...person, placement: undefined, resume: person }))];
  function stage(id: string) {
    const value = settings.candidateStages?.[id] ?? demoStages.get(id) ?? (id === 'smirnova' ? 'На рассмотрении' : 'Новый');
    return stages.includes(value) ? value : stages[0];
  }
  const stageSummary = stages.map(name => ({
    name,
    count: placedResponses.filter(person => stage(person.id) === name).length,
  }));
  const placementPeople = placedResponses.filter(person => !filter || person.placementId === filter);
  const people = placementPeople.filter(person => !stageFilter || stage(person.id) === stageFilter);
  const candidate = people.find(person => person.id === personId) ?? people[0];

  const message = candidate ? settings.messageDrafts?.[candidate.id] ?? '' : '';

  function fillMessageTemplate(text: string) {
    if (!candidate || !vacancy) return text;
    const values: Record<MessageField, string | undefined> = {
      candidate_name: candidate.name.trim().split(/\s+/)[0],
      candidate_full_name: candidate.name,
      candidate_city: candidate.city,
      candidate_role: candidate.role,
      candidate_experience: candidate.experience,
      candidate_salary: candidate.salary,
      candidate_skills: candidate.skills.join(', '),
      vacancy_title: vacancy.request.position,
      work_address: vacancy.request.location,
      placement_city: candidate.placement?.city,
    };
    return text.replace(/\{\{(\w+)\}\}/g, (token, key) => values[key as MessageField]?.trim() || token);
  }

  function insertMessageField(key: MessageField) {
    const input = templateText.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const token = '{{' + key + '}}';
    setMessageDraft(current => ({ ...current, text: current.text.slice(0, start) + token + current.text.slice(end) }));
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + token.length, start + token.length);
    });
  }

  const unresolvedFields = [...new Set(Array.from(message.matchAll(/\{\{(\w+)\}\}/g), match =>
    messageFields[match[1] as MessageField] ?? match[0]))];

  function updateMessage(text: string) {
    if (candidate) save({ ...settings, messageDrafts: { ...settings.messageDrafts, [candidate.id]: text } });
  }

  function chatChannel(person: (typeof placedResponses)[number]) {
    if (person.resume) return 'Вручную';
    const index = placedResponses.findIndex(item => item.id === person.id);
    if (index % 4 === 1) return 'Telegram';
    if (index % 4 === 2) return 'WhatsApp';
    return person.placement?.channel ?? 'Вручную';
  }

  function save(next: Settings) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSettings(next);
      setError('');
      return true;
    } catch {
      setError('Не удалось сохранить изменения.');
      return false;
    }
  }

  function saveStages() {
    const names = draft.map(name => name.trim());
    if (!names.length || names.some(name => !name) || new Set(names.map(name => name.toLocaleLowerCase('ru'))).size !== names.length) {
      setError('Укажите уникальное название для каждого этапа.');
      return;
    }
    if (managingTemplates) {
      const name = templateName.trim();
      if (!name || templates.some(item => item.id !== templateId && item.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
        setError('Укажите уникальное название шаблона.');
        return;
      }
      try {
        const updated = { id: templateId || crypto.randomUUID(), name, stages: names };
        const next = templateId ? templates.map(item => item.id === templateId ? updated : item) : [...templates, updated];
        localStorage.setItem(templatesKey, JSON.stringify(next));
        setTemplates(next);
        setTemplateId(updated.id);
        setTemplateName(name);
        setDraft(names);
        setError('');
        setTemplateSaved(true);
      } catch { setError('Не удалось сохранить шаблон.'); }
      return;
    }
  }

  const selectedStageTemplate = templates.find(item => item.id === templateId);

  const missingStages = selectedStageTemplate ? stages.flatMap(name => {
    const count = placedResponses.filter(person => stage(person.id) === name).length;
    return count && !selectedStageTemplate.stages.includes(name) ? [{ name, count }] : [];
  }) : [];
  const canApplyTemplate = selectedStageTemplate && missingStages.every(({ name }) =>
    selectedStageTemplate.stages.includes(stageTransfers[name]));

  function applyStageTemplate() {
    if (!selectedStageTemplate || !canApplyTemplate) return;
    const candidateStages = { ...settings.candidateStages };
    for (const person of placedResponses) {
      const current = stage(person.id);
      candidateStages[person.id] = selectedStageTemplate.stages.includes(current) ? current : stageTransfers[current];
    }
    if (save({
      ...settings,
      stages: selectedStageTemplate.stages,
      stageTemplateName: selectedStageTemplate.name,
      candidateStages,
    })) {
      setStageFilter('');
      setTemplateId('');
      setStageTransfers({});
    }
  }

  const stageEditor = <div className="kit-form">
        {draft.map((name, index) => <div className="kit-inline" key={index}>
          <Input aria-label={'Название этапа ' + (index + 1)} size={Size.Sm} clearable={false} value={name} onChange={event => setDraft(draft.map((value, i) => i === index ? event.target.value : value))} />
          <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} iconOnly={ChevronUp} aria-label="Выше" disabled={index === 0} onClick={() => {
            const next = [...draft];
            [next[index - 1], next[index]] = [next[index], next[index - 1]];
            setDraft(next);
          }} />
          <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} iconOnly={ChevronDown} aria-label="Ниже" disabled={index === draft.length - 1} onClick={() => {
            const next = [...draft];
            [next[index + 1], next[index]] = [next[index], next[index + 1]];
            setDraft(next);
          }} />
          <Button type={Type.Flat} color={Color.Danger} size={Size.Sm} onClick={() => setDraft(draft.filter((_, i) => i !== index))}>Удалить</Button>
        </div>)}
        <div className="lab-create-actions"><Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} onClick={() => setDraft([...draft, ''])}>Добавить этап</Button><Button type={Type.Fill} color={Color.Brand} size={Size.Sm} onClick={saveStages}>Сохранить шаблон</Button></div>
  </div>;

  if (managingTemplates) return <div className="vac-work">
    <header className="vac-list-heading">
      <h1>Шаблоны сообщений</h1>
      <Button type={Type.Fill} color={Color.Brand} size={Size.Sm} iconLeft={Plus} onClick={() => openMessageTemplate({ id: '', name: '', text: '' })}>Создать шаблон</Button>
    </header>
    <div className="message-template-grid">
      {messageTemplates.map(template => (
        <Card key={template.id} className="message-template-card" size={Size.Sm} hoverable role="button" tabIndex={0}
          onClick={() => openMessageTemplate(template)}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openMessageTemplate(template); } }}>
          <Card.Header>
            <Card.HeaderText>
              <Card.Title as="h2">{template.name}</Card.Title>
            </Card.HeaderText>
          </Card.Header>
          <Card.Content><p>{template.text}</p></Card.Content>
        </Card>
      ))}
    </div>
    <Modal open={messageEditorOpen} withBodyPadding size={Size.Md} title={messageDraft.id ? 'Редактирование шаблона' : 'Новый шаблон сообщения'}
      onOpenChange={open => { if (!open) setMessageEditorOpen(false); }}
      bottomSlot={<div className="lab-create-actions">
        <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} onClick={() => setMessageEditorOpen(false)}>Отмена</Button>
        <Button htmlType="submit" form="message-template-form" type={Type.Fill} color={Color.Brand} size={Size.Sm}>Сохранить</Button>
      </div>}>
      <form id="message-template-form" className="vacancy-form" onSubmit={event => { event.preventDefault(); saveMessageTemplate(); }}>
        <Input label="Название шаблона" required size={Size.Sm} clearable={false} value={messageDraft.name} onChange={event => setMessageDraft({ ...messageDraft, name: event.target.value })} />
        <TextArea ref={templateText} rows={10} resizeMode="vertical" label="Текст сообщения" required size={Size.Sm} value={messageDraft.text} onChange={event => setMessageDraft({ ...messageDraft, text: event.target.value })} />
        <div className="message-template-fields">{Object.entries(messageFields).map(([key, label]) =>
          <Button key={key} type={Type.Flat} color={Color.Secondary} size={Size.Xs} onClick={() => insertMessageField(key as MessageField)}>{label}</Button>)}</div>
        {error && <p role="alert">{error}</p>}
      </form>
    </Modal>
  </div>;

  return <div className="vac-work">
    {vacancy && <Button asChild className="vac-back" type={Type.Flat} color={Color.Secondary} size={Size.Sm}><Link href={LAB_VACANCIES}><ArrowLeft size={15} /> Все вакансии</Link></Button>}
    <header className="vac-list-heading">
      <div>
        <h1>{vacancy?.request.position ?? 'Вакансии'}</h1>
        {vacancy && <p>{vacancy.request.team}{vacancy.request.city && ' · ' + vacancy.request.city}</p>}
      </div>
      {vacancy ? <div className="vac-header-actions">
        <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} iconLeft={Pencil} onClick={() => onEdit(vacancy.id)}>Редактировать</Button>
        <ButtonDrop type={Type.Flat} color={Color.Secondary} size={Size.Sm} iconLeft={Ellipsis} iconOnly hideChevron placeholder="Другие действия" items={[{
          label: 'Удалить вакансию', value: 'delete', icon: Trash2,
          onClick: () => { if (window.confirm(`Удалить вакансию «${vacancy.request.position}»?`)) onDelete(vacancy.id); },
        }]} />
      </div> : <div className="vac-header-actions">
        <Button type={Type.Fill} color={Color.Brand} size={Size.Sm} iconLeft={Plus} onClick={onCreate}>Создать вакансию</Button>
      </div>}
    </header>
    {actionError && <p role="alert">{actionError}</p>}
    {error && <p role="alert">{error}</p>}
    {!vacancy && vacancies.length === 0 && <p>Вакансий пока нет.</p>}
    {!vacancy ? (vacancies.length > 0 && <div className="vac-list"><div className="vac-list-labels"><span>Вакансия</span><span>Размещения</span><span>Отклики</span><span/></div>{vacancies.map(item => {
      const ads = [...examplePlacements.filter(ad => ad.vacancyId === item.id), ...readSavedPlacements(item.id)];
      const count = responses.filter(person => ads.some(ad => ad.id === person.placementId)).length;
      return <Link key={item.id} href={vacancyHref(item.id)}>
        <div className="vac-row-title"><span className="vac-row-icon"><Briefcase size={17}/></span><div>
          <strong>{item.request.position}</strong><small>{item.request.team} · {new Date(item.createdAt).toLocaleDateString('ru-RU')}</small>
        </div></div>
        <span className="vac-row-count" aria-label={`Размещения: ${ads.length}`}>{ads.length}<small>Размещения</small></span>
        <span className="vac-row-count" aria-label={`Отклики: ${count}`}>{count}<small>Отклики</small></span>
        <ChevronRight size={16} aria-hidden="true"/>
      </Link>;
    })}</div>) : <>
      <TabsOverflow size="sm" value={tab} onValueChange={setTab} items={[
        { value: 'Заявка', label: 'Заявка' },
        { value: 'Размещение', label: 'Размещение', counter: placements.length },
        { value: 'Аналитика', label: 'Аналитика' },
        { value: 'О вакансии', label: 'О вакансии' },
      ]} />
      {tab === 'Заявка' ? <section className="vac-profile">
        <h2>Заявка на подбор</h2>
        <Select label="Связанная заявка" size={Size.Sm} clearable={false} matchTriggerWidth value={linkedRequest?.id ?? ''} placeholder="Без заявки"
          options={[{ value: '', label: 'Без заявки' }, ...availableRequests.map(item => ({ value: item.id, label: `${item.request.position} · ${new Date(item.createdAt).toLocaleDateString('ru-RU')}` }))]}
          onValueChange={value => save({ ...settings, requestId: typeof value === 'string' ? value : '' })} />
        {linkedRequest ? linkedRequest.details :
          <p>{availableRequests.length ? 'Выберите заявку на штатную клетку этой вакансии.' : vacancy.request.slotId ? 'На штатную клетку этой вакансии пока нет заявок.' : 'Вакансия создана без привязки к штатной клетке.'}</p>}
      </section> : tab === 'О вакансии' ? <section className="vac-profile vac-description">{description}</section> : tab === 'Аналитика' ? <section className="vac-stage-summary" aria-label="Сводка по стадиям">
        <h2>Сводка по стадиям</h2>
        <div className="vac-stage-summary-grid">
          {stageSummary.map(item => (
            <Card key={item.name} size={Size.Xs} className="vac-stage-summary-card">
              <Card.Header>
                <Card.HeaderText>
                  <Card.Title as="p">{item.count}</Card.Title>
                  <Card.Subtitle>{item.name}</Card.Subtitle>
                </Card.HeaderText>
              </Card.Header>
            </Card>
          ))}
        </div>
      </section> : <section className="vac-publications"><div className="vac-section-heading"><h2>Размещение</h2>
        {!publishing && <Button type={Type.Fill} color={Color.Brand} size={Size.Sm} onClick={() => {
          setChannel(publicationPlatforms.find(platform => linked[platform.id])?.channel ?? '');
          setPublicationCities(vacancy.request.city ?? '');
          setPublishing(true);
        }}>Опубликовать</Button>}</div>
        {publishing ? <form className="vac-profile" onSubmit={event => {
          event.preventDefault();
          if (!selectedPlatform || !channel || !isProfileLinked(selectedPlatform.id)) {
            setError('Для размещения выберите площадку с привязанным профилем.');
            return;
          }
          const selectedCities = cities(publicationCities);
          if (!selectedCities.length) { setError('Укажите хотя бы один город.'); return; }
          const additions = selectedCities.filter(city => !placements.some(ad =>
            ad.channel === channel && ad.city.toLocaleLowerCase('ru') === city.toLocaleLowerCase('ru')
          )).map(city => ({ id: crypto.randomUUID(), vacancyId, channel, city, title: vacancy.request.position }));
          if (!additions.length) { setError('Для выбранных городов на этой площадке уже есть размещения.'); return; }
          if (save({ ...settings, placements: [...(settings.placements ?? []), ...additions] })) setPublishing(false);
        }}>
          <h2>Новая публикация</h2>
          <p>Демо-режим. Объявления сохраняются в прототипе.</p>
          <Select label="Площадка" size={Size.Sm} clearable={false} matchTriggerWidth value={channel ?? null}
            placeholder="Выберите площадку"
            options={publicationPlatforms.map(platform => ({
              value: platform.channel,
              label: platform.channel + (linked[platform.id] ? ' · Профиль привязан' : ' · Профиль не привязан'),
              disabled: !linked[platform.id],
            }))}
            onValueChange={value => { if (typeof value === 'string') setChannel(value); }} />
          {!hasLinkedProfile && <p>Для размещения привяжите профиль в <Link href={LAB_PROFILE}>настройках профиля</Link>.</p>}
          <Input label="Города размещения" required size={Size.Sm} clearable={false} value={publicationCities} placeholder="Елабуга, Набережные Челны" onChange={event => setPublicationCities(event.target.value)} />
          <div className="lab-create-actions">
            <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} onClick={() => { setPublishing(false); setError(''); }}>Отмена</Button>
            <Button htmlType="submit" disabled={!selectedPlatform} type={Type.Fill} color={Color.Brand} size={Size.Sm}>Опубликовать в демо</Button>
          </div>
        </form> : null}
        {placements.length === 0 && <p>У вакансии пока нет размещений.</p>}
        {placements.length > 0 && <div className="placement-cards">
          {placements.map(ad => {
            const external = placementExternalLink(ad);
            return (
              <Card key={ad.id} size={Size.Sm} className="placement-card">
                <Card.Header>
                  <Card.HeaderText>
                    <Card.Title as="h3">{ad.title}</Card.Title>
                    <Card.Subtitle>{ad.channel} · {ad.city}</Card.Subtitle>
                  </Card.HeaderText>
                </Card.Header>
                {external && <Card.Content>
                  <Button asChild type={Type.Flat} color={Color.Brand} size={Size.Sm}>
                    <a href={external.href} target="_blank" rel="noopener noreferrer">{external.label}</a>
                  </Button>
                </Card.Content>}
              </Card>
            );
          })}
        </div>}
      </section>}
      <div className="vac-candidates-entry">
        <Button asChild type={Type.Fill} color={Color.Brand} size={Size.Sm}><a href={candidatesHref}>Перейти к кандидатам</a></Button>
      </div>
    </>}
  </div>;
}
