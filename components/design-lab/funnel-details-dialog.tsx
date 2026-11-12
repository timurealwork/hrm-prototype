'use client';

import { useState, type FormEvent } from 'react';
import { Alert, Button, Color, Input, Modal, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS } from '@/lib/hrm/programs';
import { FUNNEL_DESCRIPTION_LIMIT, FUNNEL_TITLE_LIMIT, funnelTitleError, saveFunnel, funnelStatus, funnelStatusOptions, type FunnelStatus } from '@/lib/hrm/funnels';
import type { FunnelConfig } from '@/lib/hrm/model';
import { transferFunnelLeads, type FunnelTransferPlan } from '@/lib/hrm/transfer';
import { Choice } from './kit-field';
import { FunnelStatusConfirmation } from './funnel-status-confirmation';

const projectOptions = HRM_PROGRAMS.map(project => ({ value: project.id, label: project.title }));

export function FunnelDetailsDialog({ funnel, initialProject, onClose, onSaved }: {
  funnel?: FunnelConfig; initialProject: string; onClose: () => void; onSaved: (message: string, id: string) => void;
}) {
  const { transact } = useHrm();
  const [status, setStatus] = useState<FunnelStatus>(funnel ? funnelStatus(funnel) : 'draft');
  const [title, setTitle] = useState(funnel?.title ?? '');
  const [description, setDescription] = useState(funnel?.description ?? '');
  const [project, setProject] = useState(funnel?.programId ?? (projectOptions.some(option => option.value === initialProject) ? initialProject : DEFAULT_PROGRAM_ID));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const titleError = submitted ? funnelTitleError(title) : '';
  const heading = funnel ? 'Редактировать воронку' : 'Создать воронку';

  function save(transfer?: FunnelTransferPlan) {
    const changedStatus = funnel && status !== funnelStatus(funnel) ? status : undefined;
    let savedId = '';
    transact(state => {
      if (transfer && funnel) transferFunnelLeads(state, funnel.id, transfer);
      savedId = saveFunnel(state, { title, description, status: changedStatus }, project, funnel?.id).id;
    });
    onSaved(funnel ? 'Изменения сохранены.' : 'Воронка создана.', savedId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setError('');
    if (funnelTitleError(title)) return;
    if (funnel && status !== funnelStatus(funnel)) {
      setConfirming(true);
      return;
    }
    try {
      save();
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  if (confirming && funnel) return <FunnelStatusConfirmation id={funnel.id} status={status}
    onCancel={() => setConfirming(false)} onConfirm={save} />;

  return <Modal open size={Size.Md} className="lab-funnel-details-dialog" {...{ ariaLabel: heading }}
    title={<Text variant="h4" weight="bold">{heading}</Text>}
    onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} htmlType="submit" form="funnel-details">{funnel ? 'Сохранить' : 'Создать'}</Button>
    </div>}>
    <form id="funnel-details" className="lab-stack" onSubmit={submit} noValidate>
      {error && <Alert className="lab-inline-alert" title={error} type={Color.Danger} role="alert" />}
      <Input label="Название воронки" required autoFocus value={title} maxLength={FUNNEL_TITLE_LIMIT}
        error={!!titleError} hintError={titleError || undefined} onChange={event => setTitle(event.target.value)} />
      <TextArea label="Описание" value={description} rows={4} inputClassName="lab-funnel-description" maxLength={FUNNEL_DESCRIPTION_LIMIT}
        onChange={event => setDescription(event.target.value)} />
      <div className="lab-funnel-details-selects">
      <Choice label="Процесс" value={project} options={projectOptions} onChange={setProject} />
      {funnel && <Choice label="Статус" value={status} onChange={value => setStatus(value as FunnelStatus)}
        options={funnelStatusOptions(funnel)} />}
      </div>
    </form>
  </Modal>;
}
