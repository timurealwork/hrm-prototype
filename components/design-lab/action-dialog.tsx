'use client';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useState } from 'react';
import { Button, Color, Modal, ModalType, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { owners } from '@/app/proto/lidy/crud-lidov/data';
import { restoreLeadStage } from '@/app/proto/lidy/crud-lidov/lead-actions';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { showNotification } from '@/components/hrm/show-notification';
import { applyLeadAction, archiveActionLabel, archiveReasons, archiveStatus, type ActionInput, type LeadAction } from './lead-model';
import { Choice } from './kit-field';
import { FilterSelect } from './filter-select';

const titles = { owner: 'Назначить ответственного', stage: 'Изменить статус', restore: 'Восстановить из архива', archive: archiveActionLabel };
export function ActionDialog({ kind, ids, statusOptions, initialStage, onClose, onDone }: {
  kind: LeadAction; ids: number[]; initialStage?: string; statusOptions: { value: string; label: string }[];
  onClose: () => void; onDone: (result: ReturnType<typeof applyLeadAction>, undo?: UndoAction) => void;
}) {
  const { state, transact, getState } = useHrm();
  const [value, setValue] = useState(() => {
    if (kind !== 'owner') return initialStage ?? '';
    const current = [...new Set(ids.map(id => state.leads[id]?.owner))];
    return current.length === 1 && current[0] !== undefined ? current[0] || '__unassigned' : '__choose';
  });
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const [commentError, setCommentError] = useState('');
  const [ownerError, setOwnerError] = useState('');
  const archiving = kind === 'archive' || (kind === 'stage' && value === archiveStatus);
  const rejecting = kind === 'stage' && state.funnels.some(funnel => funnel.stages.some(stage => stage.id === value && stage.rejectionStage));
  const validStage = kind !== 'stage' || statusOptions.some(option => option.value === value);
  function save() {
    if (!validStage) return;
    if (kind === 'owner' && value === '__choose') {
      setOwnerError('Выберите ответственного или «Не назначен».');
      return;
    }
    try {
      let result: ReturnType<typeof applyLeadAction> | undefined;
      const input: ActionInput = archiving ? { kind: 'archive', ids, value: reason, comment } :
        { kind, ids, value: kind === 'owner' && value === '__unassigned' ? '' : value, comment: rejecting ? comment.trim() : '' };
      const undo = undoableTransaction(getState, transact, s => { result = applyLeadAction(s, input); });
      if (result) onDone(result, result.done.length ? undo : undefined);
    } catch (cause) {
      const message = (cause as Error).message;
      if (archiving && reason === 'Другое' && message === 'Добавьте комментарий к причине «Другое».') {
        setCommentError(message);
      } else {
        showNotification(message, 'error');
      }
    }
  }
  if (kind === 'restore') {
    const previousStages = [...new Set(ids.map(id => restoreLeadStage(state, id)?.title).filter(Boolean))];
    const title = previousStages.length === 1 ? `Вернуть на этап «${previousStages[0]}»?` : 'Вернуть на прежние этапы?';
    return <Modal open type={ModalType.dialog} size={Size.Sm} {...{ ariaLabel: title }}
      title={<Text variant="h4" weight="bold">{title}</Text>}
      subtitle={previousStages.length > 1 ? previousStages.join(', ') : undefined}
      onOpenChange={open => { if (!open) onClose(); }}
      bottomSlot={<div className="lab-create-actions"><Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button><Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={save}>Восстановить</Button></div>} />;
  }
  return <Modal open size={Size.Sm} {...{ ariaLabel: titles[kind] }} title={<Text variant="h4" weight="bold">{titles[kind]}</Text>}
    subtitle={kind === 'archive' ? statusOptions.find(option => option.value === archiveStatus)?.label : undefined}
    onOpenChange={open => { if (!open) onClose(); }} bottomSlot={<div className="lab-create-actions"><Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button><Button size={Size.Sm} type={Type.Fill} color={Color.Brand} disabled={!validStage || (archiving && !reason) || (rejecting && !comment.trim())} onClick={save}>{archiving ? archiveActionLabel : 'Применить'}</Button></div>}>
    <div className="lab-stack">
      {ids.length > 1 && <Text>Выбрано лидов: {ids.length}</Text>}
      {kind === 'owner' && <FilterSelect size={Size.Sm} label="Ответственный" placeholder="Выберите ответственного" value={value === '__choose' ? null : value}
        error={!!ownerError} hintError={ownerError || undefined}
        options={[{ value: '__unassigned', label: 'Не назначен' }, ...[...new Set([...owners, ...Object.values(state.leads).map(lead => lead.owner)].filter(Boolean))].map(name => ({ value: name, label: name }))]}
        onChange={owner => { setValue(owner); setOwnerError(''); }} />}
      {kind === 'stage' && <Choice label="Статус" value={value} options={statusOptions} onChange={value => { setValue(value); setCommentError(''); }} />}
      {archiving && <Choice label="Причина архива" value={reason} options={archiveReasons} onChange={value => { setReason(value); setCommentError(''); }} />}
      {rejecting && <TextArea label="Причина отказа" required value={comment} maxLength={512} onChange={e => setComment(e.target.value)} />}
      {archiving && <TextArea label="Комментарий" value={comment} error={!!commentError} hintError={commentError || undefined} maxLength={512} onChange={e => { setComment(e.target.value); setCommentError(''); }} />}
    </div>
  </Modal>;
}
