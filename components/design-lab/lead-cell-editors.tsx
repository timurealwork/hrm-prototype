'use client';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useRef, useState } from 'react';
import { Button, ListItem, Popover, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { showNotification } from '@/components/hrm/show-notification';
import { owners, type Lead } from '@/app/proto/lidy/crud-lidov/data';
import { applyLeadAction } from './lead-model';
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

export function LeadStageCell({ lead, onResult, onOffer }: { lead: Lead; onResult: (message: string, error?: boolean, undo?: UndoAction) => void; onOffer: () => void }) {
  const { state, transact, getState } = useHrm();
  const handoff = useRef(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const record = state.leads[lead.id];
  const readOnly = lead.archived || lead.technical || record?.closureReason === 'transferred';
  const items = readOnly ? [] : state.funnels.find(funnel => funnel.id === record?.funnelId)?.stages
    .slice().sort((a, b) => a.order - b.order).map(stage => ({ value: stage.title, label: stage.title })) ?? [];
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const matches = items.filter(item => item.label.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').includes(normalizedQuery));
  function select(stage: string) {
    setOpen(false);
    if (stage === lead.stage) return;
    if (stage === 'Оффер') { handoff.current = true; onOffer(); return; }
    try {
      const undo = undoableTransaction(getState, transact, s => { const result = applyLeadAction(s, { kind: 'stage', ids: [lead.id], value: stage, comment: '' }); if (!result.done.length) throw new Error(result.failures.join(' ')); });
      onResult('Этап обновлён.', false, undo);
    } catch (cause) { onResult((cause as Error).message, true); }
  }
  return <span className="lab-stage-trigger" title={lead.stage || undefined} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <Popover open={open} onOpenChange={next => { setOpen(next); if (next) { handoff.current = false; setQuery(''); } }}>
      <Popover.Trigger><Button type={Type.Flat} size={Size.Xs} color={stageColor(lead.stage)} scaling={false}
        className="lab-stage-button" disabled={readOnly || !items.length}>
        <span className="lab-stage-value">{lead.stage}</span>
      </Button></Popover.Trigger>
      <Popover.Content align="start" aria-label="Выбор этапа" className="lab-stage-popover"
        onCloseAutoFocus={event => { if (handoff.current) event.preventDefault(); }}>
        <Popover.Surface search={{ value: query, onValueChange: setQuery, onClear: () => setQuery(''),
          placeholder: 'Поиск этапа', 'aria-label': 'Поиск этапа', autoFocus: true,
          emptyMessage: <Text role="status">Этапы не найдены</Text>, onKeyDown: event => {
            if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); select(matches[0].value); }
          } }}>
          {matches.length > 0 && <Popover.ScrollArea maxHeight={320}>
          {matches.map(item => <ListItem key={item.value} selected={item.value === lead.stage}
            iconRight={item.value === lead.stage ? Check : undefined} onClick={() => select(item.value)}>
            <StageLabel stage={item.value} />
          </ListItem>)}
          </Popover.ScrollArea>}
        </Popover.Surface>
      </Popover.Content>
    </Popover>
  </span>;
}
