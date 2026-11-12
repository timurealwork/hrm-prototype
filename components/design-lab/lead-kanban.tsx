'use client';

import { useState, type CSSProperties } from 'react';
import {
  Alert, Button, ButtonDrop, Card, Color, Counter, CounterVariant, IconButton, Label, type ButtonDropItem,
  Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type,
} from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import type { StageDefinition } from '@/lib/hrm/model';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { applyLeadAction } from './lead-model';
import { LeadOwnerCell } from './lead-cell-editors';
import { LeadContactActions } from './lead-contact-actions';
import type { UndoAction } from './undo-action';
import './lead-kanban.css';

const stageAccents = ['var(--text-basic-hint)', 'var(--text-info-heavy)', 'var(--text-brand-heavy)', 'var(--text-positive-heavy)'];

const priorities = [
  { label: 'Высокий', tags: ['приоритет', 'высокий', 'высокий приоритет'] },
  { label: 'Средний', tags: ['средний', 'средний приоритет'] },
  { label: 'Низкий', tags: ['низкий', 'низкий приоритет'] },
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
      <div className="lab-lead-card-labels">
        <Label type={Type.Flat} size={Size.Xs} color={Color.Warning} title={`${priority.label} приоритет`}>
          {priority.label}
        </Label>
      </div>
      <div className="lab-lead-card-description">
        <Text as="p" variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Complementary}>{lead.city || 'Город не указан'}</Text>
      </div>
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
  if (leads.some(lead => lead.archived)) columns.push({ id: '__archive', title: 'Архив', order: Infinity });

  return <div className="lab-kanban-area themes_light">
    {error && <Alert className="lab-inline-alert" type={Color.Danger} title={error} role="alert" />}
    <div className="lab-kanban" aria-label="Канбан лидов">
      {columns.map((stage, index) => {
        const archive = stage.id === '__archive';
        const items = leads.filter(lead => archive ? lead.archived : !lead.archived && lead.stage === stage.title);
        const accent = archive ? 'var(--text-basic-hint)' : stageAccents[Math.min(index, stageAccents.length - 1)];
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
            <span className="lab-kanban-stage-icon" aria-hidden="true" />
            <Text as="h2" variant={TextVariant.B1} weight={TextWeight.Medium} color={TextColor.Basic}
              shade={TextShade.Primary} className="lab-kanban-column-title">{stage.title}</Text>
            <Counter count={items.length} size={Size.Sm} variant={CounterVariant.Neutral} className="lab-preset-counter lab-kanban-column-count" />
            {stage.id === startStageId && <IconButton icon={Plus} size={Size.Sm}
              type="ghost" color={Color.Inverse} scaling={false} className="lab-kanban-add"
              aria-label={`Создать лида: ${stage.title}`} onClick={onCreate} />}
          </header>
          <div className="lab-kanban-column-cards">
            {items.map(lead => <LeadCard key={lead.id} lead={lead} actions={rowActions(lead)}
              dragged={dragged === lead.id} onDrag={finishDrag} onOpen={onOpen} onOwnerSaved={onOwnerSaved} />)}
            {!items.length && <Text as="p" variant={TextVariant.B3} shade={TextShade.Complementary}
              className="lab-kanban-empty">Нет лидов</Text>}
          </div>
        </section>;
      })}
    </div>
  </div>;
}
