'use client';

import { useState } from 'react';
import {
  Alert, Button, ButtonDrop, Card, Color, Counter, CounterVariant, IconButton, type ButtonDropItem,
  Size, Text, TextColor, TextShade, TextVariant, Type,
} from '@games-alabuga/ui-kit-dev-redesign';
import { Flag, MapPin, Plus } from 'lucide-react';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import type { StageDefinition } from '@/lib/hrm/model';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { applyLeadAction } from './lead-model';
import { LeadOwnerCell } from './lead-cell-editors';
import { LeadContactActions } from './lead-contact-actions';
import type { UndoAction } from './undo-action';
import { KanbanColumn, stageAccent } from './kanban-column';
import './lead-kanban.css';

const priorities = [
  { label: 'Высокий', tone: 'high', tags: ['приоритет', 'высокий', 'высокий приоритет'] },
  { label: 'Средний', tone: 'medium', tags: ['средний', 'средний приоритет'] },
  { label: 'Низкий', tone: 'low', tags: ['низкий', 'низкий приоритет'] },
];

function LeadCard({ lead, actions, dragged, onDrag, onOpen, onOwnerSaved }: {
  lead: Lead; actions: ButtonDropItem[]; dragged: boolean; onDrag: (id: number | null) => void;
  onOpen: (id: number) => void; onOwnerSaved: (message: string, undo?: UndoAction) => void;
}) {
  const name = lead.name || `Лид №${lead.id}`;
  const normalizedTags = lead.tags.map(tag => tag.trim().toLocaleLowerCase('ru-RU'));
  const priority = priorities.find(item => item.tags.some(tag => normalizedTags.includes(tag))) ?? priorities[1];

  return <Card size={Size.Xs} className="lab-lead-card" data-dragging={dragged || undefined}
    draggable={!lead.archived} onDragStart={event => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(lead.id));
      onDrag(lead.id);
    }} onDragEnd={() => onDrag(null)}>
    <Card.Header className="lab-lead-card-top">
      <Button type={Type.Flat} color={Color.Inverse} size={Size.Xs} scaling={false}
        className="lab-lead-card-name" onClick={() => onOpen(lead.id)}>{name}</Button>
      <ButtonDrop items={actions} iconOnly size={Size.Xs} color={Color.Secondary}
        type={Type.Ghost} disabled={!actions.length} className="lab-lead-card-actions"
        contentClassName="data-[state=closed]:animate-none" />
    </Card.Header>
    <Card.Content className="lab-lead-card-main">
      <span className="lab-lead-card-meta" data-priority={priority.tone}>
        <Flag size={16} aria-hidden="true" />
        <Text variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Complementary}><span className="sr-only">Приоритет: </span>{priority.label}</Text>
      </span>
      <span className="lab-lead-card-meta">
        <MapPin size={16} aria-hidden="true" />
        <Text variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Complementary}>{lead.city || 'Город не указан'}</Text>
      </span>
    </Card.Content>
    <Card.Footer className="lab-lead-card-footer">
      <div className="lab-lead-card-owner-slot"><LeadOwnerCell lead={lead} onSaved={onOwnerSaved} size={Size.Xs} /></div>
      <LeadContactActions lead={lead} />
    </Card.Footer>
  </Card>;
}

export function LeadKanban({ leads, stages, onOpen, onCreate, startStageId, rowActions, onOwnerSaved }: {
  leads: Lead[]; stages: StageDefinition[]; onOpen: (id: number) => void;
  onCreate: () => void; startStageId: string; onOwnerSaved: (message: string, undo?: UndoAction) => void; rowActions: (lead: Lead) => ButtonDropItem[];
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
  if (!columns.length && leads.some(lead => !lead.archived)) {
    columns.push({ id: '', title: 'Без этапа', order: 0 });
  }
  if (!columns.some(stage => stage.archiveStage) && leads.some(lead => lead.archived)) {
    columns.push({ id: '__archive', title: 'Архив', order: Infinity });
  }

  return <div className="lab-kanban-area">
    {error && <Alert className="lab-inline-alert" type={Color.Danger} title={error} role="alert" />}
    <div className="lab-kanban" aria-label="Канбан лидов">
      {columns.map((stage, index) => {
        const archive = stage.archiveStage || stage.id === '__archive';
        const items = leads.filter(lead => lead.archived ? archive : lead.stage === (stage.id ? stage.title : ''));
        const accent = stageAccent(stage.color, index);
        return <KanbanColumn key={stage.id} aria-label={`${stage.title}: ${items.length}`}
          title={stage.title} accent={accent} data-drop-target={dropTarget === stage.id || undefined}
          trailing={<><Counter count={items.length} size={Size.Sm} variant={CounterVariant.Neutral} className="lab-preset-counter lab-kanban-column-count" />
            {stage.id && stage.id === startStageId && <IconButton icon={Plus} size={Size.Sm}
              type="ghost" color={Color.Inverse} scaling={false} className="lab-kanban-add"
              aria-label={`Создать лида: ${stage.title}`} onClick={onCreate} />}</>}
          onDragOver={event => {
            if (dragged === null || archive || !stage.id) return;
            event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(stage.id);
          }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null);
          }} onDrop={event => {
            event.preventDefault();
            const lead = leads.find(item => item.id === dragged);
            if (lead && !lead.archived && !archive && stage.id && lead.stage !== stage.title) move(lead.id, stage.title);
            finishDrag(null);
          }}>
            {items.map(lead => <LeadCard key={lead.id} lead={lead} actions={rowActions(lead)}
              dragged={dragged === lead.id} onDrag={finishDrag} onOpen={onOpen} onOwnerSaved={onOwnerSaved} />)}
            {!items.length && <Text as="p" variant={TextVariant.B3} shade={TextShade.Complementary}
              className="lab-kanban-empty">Нет лидов</Text>}
        </KanbanColumn>;
      })}
    </div>
  </div>;
}
