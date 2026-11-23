'use client';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useRef, useState } from 'react';
import { Button, Color, ListItem, Popover, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { outgoingStages } from '@/lib/hrm/stage-transitions';
import { showNotification } from '@/components/hrm/show-notification';
import { owners, type Lead } from '@/app/proto/lidy/crud-lidov/data';
import { applyLeadAction, archiveStatus, archiveStatusLabel } from './lead-model';
import { ResponsiblePicker, ResponsibleProfile } from './responsible-picker';
import { FilterSelect } from './filter-select';
import { StageLabel, stageColor } from './stage-label';

type CellProps = { lead: Lead; onSaved: (message: string, undo?: UndoAction) => void };

export function LeadOwnerCell({ lead, onSaved, size = Size.Sm, asSelect = false }: CellProps & { size?: Size; asSelect?: boolean }) {
  const { state, transact, getState } = useHrm();
  if (lead.archived || lead.technical || state.leads[lead.id]?.closureReason === 'transferred') return <ResponsibleProfile name={lead.owner} />;
  const options = [...owners, ...Object.values(state.leads).map(record => record.owner)];
  const ariaLabel = `Изменить ответственного: ${lead.name}. Сейчас: ${lead.owner || 'Не назначен'}`;
  function saveOwner(owner: string) {
    if (owner === lead.owner) return null;
    try {
      const undo = undoableTransaction(getState, transact, s => { const result = applyLeadAction(s, { kind: 'owner', ids: [lead.id], value: owner, comment: '' }); if (!result.done.length) throw new Error(result.failures.join(' ')); });
      onSaved('Ответственный обновлён.', undo); return null;
    } catch (cause) { return (cause as Error).message; }
  }

  if (asSelect) return <div onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <FilterSelect size={size} value={lead.owner || '__unassigned'} ariaLabel={ariaLabel}
      options={[{ value: '__unassigned', label: 'Не назначен' }, ...[...new Set(options.filter(Boolean))].map(name => ({ value: name, label: name }))]}
      onChange={owner => {
        const failure = saveOwner(owner === '__unassigned' ? '' : owner);
        if (failure) showNotification(failure, 'error');
      }} />
  </div>;
  return <ResponsiblePicker cell size={size} value={lead.owner} options={options} ariaLabel={ariaLabel} onChange={saveOwner} />;
}

export function LeadStageCell({ lead, onSaved, onArchive, onReject }: CellProps & { onArchive: () => void; onReject: (stageId: string) => void }) {
  const { state, transact, getState } = useHrm();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const openingArchive = useRef(false);
  const record = state.leads[lead.id];
  const funnel = state.funnels.find(item => item.id === record?.funnelId);
  const current = funnel?.stages.find(stage => stage.id === record?.stageId);
  const title = lead.archived ? funnel?.stages.find(stage => stage.archiveStage)?.title ?? lead.stage : lead.stage;
  const editable = record?.active && !record.archived && !record.technical && !record.closureReason && funnel;
  const destinations = editable ? outgoingStages(funnel, record.stageId) : [];
  const items = [...(current ? [current] : []), ...destinations, { id: archiveStatus, title: archiveStatusLabel(funnel), color: 'danger' }];
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const matches = items.filter(item => item.title.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').includes(normalizedQuery));
  function select(stageId: string) {
    if (stageId === archiveStatus) {
      openingArchive.current = true;
      setOpen(false);
      onArchive();
      return;
    }
    setOpen(false);
    if (stageId === record?.stageId) return;
    if (destinations.some(stage => stage.id === stageId && stage.rejectionStage)) { openingArchive.current = true; onReject(stageId); return; }
    try {
      const undo = undoableTransaction(getState, transact, next => {
        const result = applyLeadAction(next, { kind: 'stage', ids: [lead.id], value: stageId, comment: '' });
        if (result.failures.length) throw new Error(result.failures.join(' '));
      });
      onSaved('Этап обновлён.', undo);
    } catch (cause) { showNotification((cause as Error).message, 'error'); }
  }
  if (!editable) return <StageLabel stage={title} color={lead.archived ? Color.Danger : stageColor(title, current?.color)} />;
  return <span className="lab-stage-trigger" title={title || undefined} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <Popover open={open} onOpenChange={next => { setOpen(next); if (next) { openingArchive.current = false; setQuery(''); } }}>
      <Popover.Trigger><Button type={Type.Flat} size={Size.Xs} color={stageColor(title, current?.color)} scaling={false}
        className="lab-stage-button" aria-label={`Изменить этап: ${lead.name}. Сейчас: ${title || 'Без этапа'}`}>
        <span className="lab-stage-value">{title || '—'}</span>
      </Button></Popover.Trigger>
      <Popover.Content align="start" aria-label="Выбор этапа" className="lab-stage-popover"
        onCloseAutoFocus={event => { if (openingArchive.current) event.preventDefault(); }}>
        <Popover.Surface search={{ value: query, onValueChange: setQuery, onClear: () => setQuery(''),
          placeholder: 'Поиск этапа', 'aria-label': 'Поиск этапа', autoFocus: true,
          emptyMessage: <Text role="status">Этапы не найдены</Text>, onKeyDown: event => {
            if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); select(matches[0].id); }
          } }}>
          {matches.length > 0 && <Popover.ScrollArea maxHeight={320}>
          {matches.map(item => <ListItem key={item.id} selected={item.id === record?.stageId}
            iconRight={item.id === record?.stageId ? Check : undefined} onClick={() => select(item.id)}>
            <StageLabel stage={item.title} color={stageColor(item.title, item.color)} />
          </ListItem>)}
          </Popover.ScrollArea>}
        </Popover.Surface>
      </Popover.Content>
    </Popover>
  </span>;
}
