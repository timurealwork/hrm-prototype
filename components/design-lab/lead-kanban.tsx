'use client';

import { useState, type CSSProperties } from 'react';
import {
  Alert, Avatar, Button, ButtonDrop, Card, Color, IconButton, type ButtonDropItem,
  Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type,
} from '@games-alabuga/ui-kit-dev-redesign';
import { Circle, CircleCheck, Flag, Plus } from 'lucide-react';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import type { StageDefinition } from '@/lib/hrm/model';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { applyLeadAction } from './lead-model';
import './lead-kanban.css';

const stageAccents = ['var(--text-basic-hint)', 'var(--text-info-heavy)', 'var(--text-brand-heavy)', 'var(--text-positive-heavy)'];

function displayDate(value: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Moscow' });
}

function LeadCard({ lead, actions, dragged, onDrag, onOpen }: {
  lead: Lead; actions: ButtonDropItem[]; dragged: boolean; onDrag: (id: number | null) => void;
  onOpen: (id: number) => void;
}) {
  const priority = lead.tags.includes('Приоритет');
  const secondaryTag = lead.tags.find(tag => tag !== 'Приоритет');
  const initials = lead.owner.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('');
  const name = lead.name || `Лид №${lead.id}`;
  const created = displayDate(lead.created);

  return <Card size={Size.Xs} className="lab-lead-card" data-dragging={dragged || undefined}
    draggable={!lead.archived} onDragStart={event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(lead.id));
      onDrag(lead.id);
    }} onDragEnd={() => onDrag(null)}>
    <Card.Header className="lab-lead-card-top">
      <div className="lab-lead-card-labels">
        <Text as="span" variant={TextVariant.C2} color={TextColor.Basic} shade={TextShade.Complementary}
          className="lab-lead-card-source" title={lead.source || 'Источник не указан'}>{lead.source || 'Без источника'}</Text>
        {priority && <Text as="span" variant={TextVariant.C2} color={TextColor.Danger} className="lab-lead-card-priority"><Flag size={11} aria-hidden="true" />Приоритет</Text>}
      </div>
      <ButtonDrop items={actions} iconOnly size={Size.Xs} color={Color.Secondary}
        type={Type.Ghost} disabled={!actions.length}
        contentClassName="data-[state=closed]:animate-none" />
    </Card.Header>
    <Card.Content className="lab-lead-card-main">
      <Button type={Type.Flat} color={Color.Inverse} size={Size.Xs} scaling={false}
        className="lab-lead-card-name" onClick={() => onOpen(lead.id)}>{name}</Button>
      <Text as="p" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Complementary}
        className="lab-lead-card-description">{[lead.city, secondaryTag].filter(Boolean).join(' · ') || 'Город не указан'}</Text>
      <Text as="p" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Complementary}
        className="lab-lead-card-contact">{lead.phone || lead.telegram || lead.email || 'Контакт не указан'}</Text>
    </Card.Content>
    <Card.Footer className="lab-lead-card-footer">
      <div className="lab-lead-card-owner" title={`Ответственный: ${lead.owner || 'Не назначен'}`}>
        <Avatar size={22} initials={initials || undefined} alt={lead.owner || 'Не назначен'} />
        <Text as="span" variant={TextVariant.C2} color={TextColor.Basic} shade={TextShade.Complementary}
          className="lab-lead-card-owner-name">{lead.owner || 'Не назначен'}</Text>
      </div>
      {created && <time dateTime={lead.created} title={`Добавлен ${lead.created}`} className="lab-lead-card-date">
        <Text variant={TextVariant.C2} color={TextColor.Basic} shade={TextShade.Complementary}>{created}</Text>
      </time>}
    </Card.Footer>
  </Card>;
}

export function LeadKanban({ leads, stages, onOpen, onCreate, startStageId, rowActions }: {
  leads: Lead[]; stages: StageDefinition[]; onOpen: (id: number) => void;
  onCreate: () => void; startStageId: string; rowActions: (lead: Lead) => ButtonDropItem[];
}) {
  const { transact } = useHrm();
  const [error, setError] = useState('');
  const [dragged, setDragged] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  function finishDrag(id: number | null) { setDragged(id); if (id === null) setDropTarget(null); }
  function move(id: number, title: string) {
    try {
      transact(next => {
        const result = applyLeadAction(next, { kind: 'stage', ids: [id], value: title, comment: '' });
        if (result.failures.length) throw new Error(result.failures.join(' '));
      });
      setError('');
    } catch (cause) { setError((cause as Error).message); }
  }
  const columns = [...stages].sort((a, b) => a.order - b.order);
  if (leads.some(lead => lead.archived)) columns.push({ id: '__archive', title: 'Архив', order: Infinity });

  return <div className="lab-kanban-area themes_light">
    {error && <Alert className="lab-inline-alert" type={Color.Danger} title={error} role="alert" />}
    <div className="lab-kanban" aria-label="Канбан лидов">
      {columns.map((stage, index) => {
        const archive = stage.id === '__archive';
        const items = leads.filter(lead => archive ? lead.archived : !lead.archived && lead.stage === stage.title);
        const accent = archive ? 'var(--text-basic-hint)' : stageAccents[Math.min(index, stageAccents.length - 1)];
        const StatusIcon = !archive && index === stages.length - 1 ? CircleCheck : Circle;
        return <section key={stage.id} className="lab-kanban-column" aria-label={`${stage.title}: ${items.length}`}
          style={{ '--kanban-stage-accent': accent } as CSSProperties} data-drop-target={dropTarget === stage.id || undefined}
          onDragOver={event => {
            if (dragged === null || archive) return;
            event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(stage.id);
          }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null);
          }} onDrop={event => {
            event.preventDefault();
            const lead = leads.find(item => item.id === dragged);
            if (lead && !lead.archived && !archive && lead.stage !== stage.title) move(lead.id, stage.title);
            finishDrag(null);
          }}>
          <header className="lab-kanban-column-header">
            <StatusIcon size={14} strokeWidth={1.5} className="lab-kanban-stage-icon" aria-hidden="true" />
            <Text as="h2" variant={TextVariant.B3} weight={TextWeight.Medium} color={TextColor.Basic}
              shade={TextShade.Primary} className="lab-kanban-column-title">{stage.title}</Text>
            <Text as="span" variant={TextVariant.C2} color={TextColor.Basic} shade={TextShade.Complementary}
              className="lab-kanban-column-count">{items.length}</Text>
            {stage.id === startStageId && <IconButton icon={Plus} size={Size.Xs} iconSize={14}
              type="ghost" color={Color.Inverse} scaling={false} className="lab-kanban-add"
              aria-label={`Создать лида: ${stage.title}`} onClick={onCreate} />}
          </header>
          <div className="lab-kanban-column-cards">
            {items.map(lead => <LeadCard key={lead.id} lead={lead} actions={rowActions(lead)}
              dragged={dragged === lead.id} onDrag={finishDrag} onOpen={onOpen} />)}
            {!items.length && <Text as="p" variant={TextVariant.B3} shade={TextShade.Complementary}
              className="lab-kanban-empty">Нет лидов</Text>}
          </div>
        </section>;
      })}
    </div>
  </div>;
}
