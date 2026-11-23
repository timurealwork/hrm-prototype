'use client';

import { showNotification } from '@/components/hrm/show-notification';
import { useState } from 'react';
import {
  Button, ButtonDrop, Card, Color, Counter, CounterVariant, IconButton, type ButtonDropItem,
  Size, Text, TextColor, TextShade, TextVariant, Type,
} from '@games-alabuga/ui-kit-dev-redesign';
import { Flag, MapPin, Plus } from 'lucide-react';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import type { StageDefinition } from '@/lib/hrm/model';
import { outgoingStages } from '@/lib/hrm/stage-transitions';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { moveKanbanLead, orderKanbanCards, type KanbanPosition } from './lead-model';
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

function leadDropPosition(column: HTMLElement, y: number): KanbanPosition {
  let lastId: number | null = null;
  for (const card of column.querySelectorAll<HTMLElement>('[data-kanban-lead-id]')) {
    const leadId = Number(card.dataset.kanbanLeadId);
    const bounds = card.getBoundingClientRect();
    if (y <= bounds.bottom) {
      return { leadId, edge: y < bounds.top + bounds.height / 2 ? 'before' : 'after' };
    }
    lastId = leadId;
  }
  return lastId === null ? null : { leadId: lastId, edge: 'after' };
}

function LeadCard({ lead, actions, dragged, dropEdge, onDrag, onOpen, onOwnerSaved }: {
  lead: Lead; actions: ButtonDropItem[]; dragged: boolean; onDrag: (id: number | null) => void;
  dropEdge?: NonNullable<KanbanPosition>['edge'];
  onOpen: (id: number) => void; onOwnerSaved: (message: string, undo?: UndoAction) => void;
}) {
  const name = lead.name || `Лид №${lead.id}`;
  const normalizedTags = lead.tags.map(tag => tag.trim().toLocaleLowerCase('ru-RU'));
  const priority = priorities.find(item => item.tags.some(tag => normalizedTags.includes(tag))) ?? priorities[1];

  return <Card size={Size.Xs} className="lab-lead-card" data-dragging={dragged || undefined}
    data-kanban-lead-id={lead.id} data-drop-edge={dropEdge}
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

export function LeadKanban({ funnelId, leads, stages, hideEmptyStages, onOpen, onCreate, startStageId, rowActions, onOwnerSaved, onReject }: {
  funnelId: string; leads: Lead[]; stages: StageDefinition[]; onOpen: (id: number) => void;
  hideEmptyStages: boolean;
  onReject: (leadId: number, stageId: string) => void;
  onCreate?: () => void; startStageId: string; onOwnerSaved: (message: string, undo?: UndoAction) => void; rowActions: (lead: Lead) => ButtonDropItem[];
}) {
  const { state, transact } = useHrm();
  const [dragged, setDragged] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{ stageId: string; position: KanbanPosition } | null>(null);
  function finishDrag(id: number | null) { setDragged(id); if (id === null) setDropTarget(null); }
  const funnel = state.funnels.find(item => item.id === funnelId);
  const draggedLead = dragged === null ? undefined : state.leads[dragged];
  const dropStages = new Set(draggedLead?.active && draggedLead.funnelId === funnelId && !draggedLead.technical && funnel
    ? [draggedLead.stageId, ...outgoingStages(funnel, draggedLead.stageId).map(stage => stage.id)] : []);
  const columns = [...stages].sort((a, b) => a.order - b.order);
  if (!columns.length && leads.some(lead => !lead.archived)) {
    columns.push({ id: '', title: 'Без этапа', order: 0 });
  }
  if (!columns.some(stage => stage.archiveStage) && leads.some(lead => lead.archived)) {
    columns.push({ id: '__archive', title: 'Архив', order: Infinity });
  }

  return <div className="lab-kanban-area">
    <div className="lab-kanban" aria-label="Канбан лидов">
      {columns.map((stage, index) => {
        const archive = stage.archiveStage || stage.id === '__archive';
        const matching = leads.filter(lead => lead.archived ? archive : state.leads[lead.id]?.stageId === stage.id);
        const items = archive ? matching : orderKanbanCards(matching, state, funnelId, stage.id);
        const acceptsDrop = !!stage.id && !archive && dropStages.has(stage.id);
        if (hideEmptyStages && !items.length && !acceptsDrop) return null;
        const accent = stageAccent(stage.color, index);
        const isDropColumn = acceptsDrop && dropTarget?.stageId === stage.id;
        const dropPosition = isDropColumn ? dropTarget.position : null;
        return <KanbanColumn key={stage.id} aria-label={`${stage.title}: ${items.length}`}
          title={stage.title} accent={accent} data-drop-target={isDropColumn || undefined}
          trailing={<><Counter count={items.length} size={Size.Sm} variant={CounterVariant.Neutral} className="lab-preset-counter lab-kanban-column-count" />
            {onCreate && stage.id && stage.id === startStageId && <IconButton icon={Plus} size={Size.Sm}
              type="ghost" color={Color.Inverse} scaling={false} className="lab-kanban-add"
              aria-label={`Создать лида: ${stage.title}`} onClick={onCreate} />}</>}
          onDragOver={event => {
            if (!acceptsDrop) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            const position = leadDropPosition(event.currentTarget, event.clientY);
            setDropTarget(previous => previous?.stageId === stage.id
              && previous.position?.leadId === position?.leadId && previous.position?.edge === position?.edge
              ? previous : { stageId: stage.id, position });
          }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setDropTarget(previous => previous?.stageId === stage.id ? null : previous);
            }
          }} onDrop={event => {
            if (dragged === null || !acceptsDrop) return;
            event.preventDefault();
            const position = leadDropPosition(event.currentTarget, event.clientY);
            finishDrag(null);
            const sourceIndex = items.findIndex(lead => lead.id === dragged);
            if (sourceIndex !== -1 && position) {
              const anchorIndex = items.findIndex(lead => lead.id === position.leadId);
              const insertionIndex = anchorIndex + Number(position.edge === 'after');
              if (insertionIndex === sourceIndex || insertionIndex === sourceIndex + 1) return;
            }
            if (stage.rejectionStage && state.leads[dragged]?.stageId !== stage.id) { onReject(dragged, stage.id); return; }
            try {
              transact(next => moveKanbanLead(next, funnelId, stage.id, dragged, position));
            } catch (cause) { showNotification((cause as Error).message, 'error'); }
          }}>
            {items.map(lead => <LeadCard key={lead.id} lead={lead} actions={rowActions(lead)}
              dropEdge={dropPosition?.leadId === lead.id && lead.id !== dragged ? dropPosition.edge : undefined}
              dragged={dragged === lead.id} onDrag={finishDrag} onOpen={onOpen} onOwnerSaved={onOwnerSaved} />)}
            {!items.length && <Text as="p" variant={TextVariant.B3} shade={TextShade.Complementary}
              className="lab-kanban-empty" data-drop-edge={isDropColumn ? 'before' : undefined}>Нет лидов</Text>}
        </KanbanColumn>;
      })}
    </div>
  </div>;
}
