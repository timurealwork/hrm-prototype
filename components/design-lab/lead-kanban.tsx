'use client';
import { useState } from 'react';
import { Alert, Button, Card, Color, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import type { StageDefinition } from '@/lib/hrm/model';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { applyLeadAction } from './lead-model';
import { Choice } from './kit-field';

export function LeadKanban({ leads, stages, onOpen }: { leads: Lead[]; stages: StageDefinition[]; onOpen: (id: number) => void }) {
  const { transact } = useHrm(); const [error, setError] = useState(''); const [dragged, setDragged] = useState<number | null>(null);
  function move(id: number, title: string) { try { transact(next => { const result = applyLeadAction(next, { kind: 'stage', ids: [id], value: title, comment: '' }); if (result.failures.length) throw new Error(result.failures.join(' ')); }); setError(''); } catch (cause) { setError((cause as Error).message); } }
  const columns = [...stages.slice().sort((a, b) => a.order - b.order).map(stage => stage.title), ...(leads.some(lead => lead.archived) ? ['Архив'] : [])];
  return <div className="lab-stack lab-kanban-area">{error && <Alert type={Color.Danger} title={error} />}<div className="lab-kanban" aria-label="Канбан лидов">{columns.map(title => { const items = leads.filter(lead => lead.stage === title); return <section key={title} className="lab-kanban-column" onDragOver={event => { if (title !== 'Архив') event.preventDefault(); }} onDrop={event => { event.preventDefault(); if (dragged !== null && title !== 'Архив') move(dragged, title); setDragged(null); }}><Text as="h2" variant="h4">{title} · {items.length}</Text>{items.map(lead => <Card key={lead.id} size={Size.Xs} draggable={!lead.archived} onDragStart={() => setDragged(lead.id)} onDragEnd={() => setDragged(null)}><div className="lab-stack"><Button type={Type.Ghost} size={Size.Sm} onClick={() => onOpen(lead.id)}>{lead.name || `Лид №${lead.id}`}</Button><Text>{lead.owner || 'Не назначен'}</Text><Text>{lead.phone || lead.telegram || 'Контакт не указан'}</Text>{!lead.archived && <Choice label="Этап" value={lead.stage} options={stages.map(stage => stage.title)} onChange={next => move(lead.id, next)} />}</div></Card>)}{!items.length && <Text>Нет лидов</Text>}</section>; })}</div></div>;
}
