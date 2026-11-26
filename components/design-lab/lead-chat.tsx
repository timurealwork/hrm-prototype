'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Color, IconButton, ListItem, Size, Text, TextArea, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronUp, Maximize2, Minus, Minimize2, X } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { projectLead } from '@/lib/hrm/selectors';
import { readMessageTemplates, type MessageTemplate } from '@/lib/requests/message-templates';
import { readVacancyLinks } from '@/lib/requests/vacancy-links';
import './lead-chat.css';

type Thread = { draft: string; messages: string[] };
type ResumeFact = { label: string; value: string };

const resumeLabels = ['Опыт работы, лет', 'Опыт работы', 'Краткое описание опыта', 'Навыки', 'Документы об образовании', 'Образование', 'Ожидания по зарплате'];

function readThread(key: string): Thread {
  const saved = JSON.parse(localStorage.getItem(key) ?? '{}');
  return {
    draft: typeof saved?.draft === 'string' ? saved.draft : '',
    messages: Array.isArray(saved?.messages) ? saved.messages.filter((item: unknown) => typeof item === 'string') : [],
  };
}

function textValue(value: unknown): string {
  if (value == null || value === '') return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const record = value as { amount?: unknown; kind?: unknown };
    if (typeof record.amount === 'number') return new Intl.NumberFormat('ru-RU').format(record.amount) + ' ₽';
    if (typeof record.kind === 'string') return record.kind;
  }
  return '';
}

function experienceText(value: string) {
  if (value === '0') return 'Без опыта';
  if (!/^\d+$/.test(value)) return value;
  const years = Number(value);
  const mod10 = years % 10;
  const mod100 = years % 100;
  const word = mod10 === 1 && mod100 !== 11 ? 'год' : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'года' : 'лет';
  return `${years} ${word}`;
}

export function LeadChat({ id, name, activation, onClose }: { id: number; name: string; activation: number; onClose: () => void }) {
  const key = 'hrm:headhunter-chat:' + id;
  const { state } = useHrm();
  const [thread, setThread] = useState<Thread>({ draft: '', messages: [] });
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [vacancyTitle, setVacancyTitle] = useState('');
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);

  const record = state.leads[id];
  const funnelId = record?.funnelId;
  let lead: ReturnType<typeof projectLead> | undefined;
  try { lead = record ? projectLead(state, record) : undefined; }
  catch { lead = undefined; }
  const stored = { ...(record ? state.candidates[record.candidateId]?.values : {}), ...record?.values };
  const facts = resumeLabels.flatMap(label => {
    const entry = Object.entries(stored).find(([fieldId]) => state.definitions[fieldId]?.label === label);
    const value = label === 'Опыт работы, лет' ? experienceText(textValue(entry?.[1]?.value)) : textValue(entry?.[1]?.value);
    return value ? [{ label: label === 'Документы об образовании' ? 'Образование' : label, value }] : [];
  });
  const contacts = [lead?.phone, lead?.email].filter(Boolean).join(' · ');

  useEffect(() => {
    try { setThread(readThread(key)); }
    catch { setError('Не удалось загрузить переписку.'); }
  }, [key]);
  useEffect(() => {
    try { setTemplates(readMessageTemplates()); }
    catch { setError('Не удалось загрузить шаблоны сообщений.'); }
  }, []);
  useEffect(() => {
    if (!funnelId) return;
    setVacancyTitle(readVacancyLinks().find(link => link.funnelId === funnelId)?.title ?? '');
  }, [funnelId]);
  useEffect(() => {
    setCollapsed(false);
    panel.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    input.current?.focus({ preventScroll: true });
  }, [activation]);
  useEffect(() => { if (!collapsed) input.current?.focus(); }, [collapsed]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [thread.messages, collapsed]);

  function update(draft: string, send = false) {
    try {
      const current = readThread(key);
      const next = { draft, messages: send ? [...current.messages, thread.draft.trim()] : current.messages };
      localStorage.setItem(key, JSON.stringify(next));
      setThread(next);
      setError('');
    } catch {
      if (!send) setThread({ ...thread, draft });
      setError('Не удалось сохранить переписку в браузере.');
    }
  }

  function chooseTemplate(template: MessageTemplate) {
    const experience = facts.find(fact => fact.label.startsWith('Опыт'))?.value;
    const values: Record<string, string | undefined> = {
      candidate_name: lead?.name.trim().split(/\s+/)[0],
      candidate_full_name: lead?.name,
      candidate_city: lead?.city,
      candidate_experience: experience,
      candidate_salary: facts.find(fact => fact.label === 'Ожидания по зарплате')?.value,
      candidate_skills: facts.find(fact => fact.label === 'Навыки')?.value,
      vacancy_title: vacancyTitle || lead?.process,
      placement_city: lead?.city,
    };
    update(template.text.replace(/\{\{(\w+)\}\}/g, (token, keyName) => values[keyName]?.trim() || token));
    input.current?.focus();
  }

  return <section ref={panel} role="dialog" aria-label={'Чат HeadHunter · ' + name}
    className={'hh-chat' + (collapsed ? ' hh-chat-collapsed' : expanded ? ' hh-chat-expanded' : '')}>
    <header className="hh-chat-header">
      <button className="hh-chat-title" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{name}</button>
      <IconButton type="ghost" size={Size.Xs} icon={collapsed ? ChevronUp : Minus}
        aria-label={collapsed ? 'Восстановить чат' : 'Свернуть чат'} onClick={() => setCollapsed(!collapsed)} />
      <IconButton type="ghost" size={Size.Xs} icon={expanded && !collapsed ? Minimize2 : Maximize2}
        aria-label={expanded && !collapsed ? 'Обычный размер' : 'Развернуть чат'} onClick={() => { setExpanded(collapsed || !expanded); setCollapsed(false); }} />
      <IconButton type="ghost" size={Size.Xs} icon={X} aria-label="Закрыть чат" onClick={onClose} />
    </header>
    {!collapsed && <div className="hh-chat-stage">
      {expanded && <aside className="hh-chat-resume" aria-label="Резюме">
        <div>
          <Text as="p" variant={TextVariant.C1} color={TextColor.Basic} shade={TextShade.Secondary}>Резюме</Text>
          <Text as="h2" variant={TextVariant.H4} weight={TextWeight.Semibold}>{lead?.name || name}</Text>
          <Text as="p" variant={TextVariant.B2}>{[vacancyTitle || lead?.process, lead?.city].filter(Boolean).join(' · ')}</Text>
        </div>
        {contacts && <Text as="p" variant={TextVariant.B2}>{contacts}</Text>}
        {facts.map(fact => <ResumeLine key={fact.label} {...fact} />)}
        {!contacts && facts.length === 0 && <Text as="p" variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Secondary}>В карточке кандидата пока нет данных резюме.</Text>}
      </aside>}
      <div className="hh-chat-column">
        <div className="hh-chat-channel">HeadHunter</div>
        <div className="hh-chat-log" role="log" aria-label="Переписка" ref={log}>
          {thread.messages.map((message, index) => <p key={index}>{message}</p>)}
        </div>
        <div className="hh-chat-compose">
          {expanded && <div className="hh-chat-templates" role="group" aria-label="Шаблоны сообщений">
            <Text as="p" variant={TextVariant.B2} weight={TextWeight.Semibold}>Шаблоны сообщений</Text>
            {templates.map(template => <ListItem key={template.id} size={Size.Sm} title={template.name} onClick={() => chooseTemplate(template)} />)}
          </div>}
          <form className="hh-chat-form" onSubmit={event => { event.preventDefault(); if (thread.draft.trim()) update('', true); }}>
            <TextArea ref={input} aria-label="Сообщение кандидату" placeholder="Напишите сообщение…" rows={3}
              value={thread.draft} onChange={event => update(event.target.value)} />
            {error && <small role="alert">{error}</small>}
            <Button htmlType="submit" type={Type.Fill} color={Color.Brand} size={Size.Sm} disabled={!thread.draft.trim()}>Отправить в демо</Button>
          </form>
        </div>
      </div>
    </div>}
  </section>;
}

function ResumeLine({ label, value }: ResumeFact) {
  return <div>
    <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Semibold}>{label}</Text>
    <Text as="p" variant={TextVariant.B2}>{value}</Text>
  </div>;
}
