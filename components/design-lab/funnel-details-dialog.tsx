'use client';

import { useState, type FormEvent } from 'react';
import { Alert, Button, Color, Input, Modal, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS } from '@/lib/hrm/programs';
import { FUNNEL_DESCRIPTION_LIMIT, FUNNEL_TITLE_LIMIT, funnelTitleError, saveFunnel, funnelStatus, funnelStatuses, type FunnelStatus } from '@/lib/hrm/funnels';
import type { FunnelConfig } from '@/lib/hrm/model';
import { Choice } from './kit-field';

const projectOptions = HRM_PROGRAMS.map(project => ({ value: project.id, label: project.title }));

export function FunnelDetailsDialog({ funnel, initialProject, onClose, onSaved }: {
  funnel?: FunnelConfig; initialProject: string; onClose: () => void; onSaved: (message: string) => void;
}) {
  const { state, transact } = useHrm();
  const [status, setStatus] = useState<FunnelStatus>(funnel ? funnelStatus(funnel) : 'draft');
  const hasLeads = funnel && Object.values(state.leads).some(lead => lead.funnelId === funnel.id);
  const [title, setTitle] = useState(funnel?.title ?? '');
  const [description, setDescription] = useState(funnel?.description ?? '');
  const [project, setProject] = useState(projectOptions.some(option => option.value === initialProject) ? initialProject : DEFAULT_PROGRAM_ID);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const titleError = submitted ? funnelTitleError(title) : '';
  const heading = funnel ? 'Редактировать воронку' : 'Создать воронку';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setError('');
    if (funnelTitleError(title)) return;
    try {
      transact(state => saveFunnel(state, { title, description, status }, project, funnel?.id));
      onSaved(funnel ? 'Изменения сохранены.' : 'Воронка создана.');
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return <Modal open size={Size.Md} {...{ ariaLabel: heading }}
    title={<Text variant="h4" weight="bold">{heading}</Text>}
    onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} htmlType="submit" form="funnel-details">{funnel ? 'Сохранить' : 'Создать'}</Button>
    </div>}>
    <form id="funnel-details" className="lab-stack" onSubmit={submit} noValidate>
      {error && <Alert className="lab-inline-alert" title={error} type={Color.Danger} role="alert" />}
      <Input label="Название" required autoFocus value={title} maxLength={FUNNEL_TITLE_LIMIT}
        error={!!titleError} hintError={titleError || undefined} onChange={event => setTitle(event.target.value)} />
      <TextArea label="Описание" value={description} maxLength={FUNNEL_DESCRIPTION_LIMIT}
        onChange={event => setDescription(event.target.value)} />
      {!funnel && <Choice label="Проект" value={project} options={projectOptions} onChange={setProject} />}
      {funnel && <Choice label="Статус" value={status} onChange={value => setStatus(value as FunnelStatus)}
        options={Object.entries(funnelStatuses).filter(([value]) => value !== 'draft' || !hasLeads || status === 'draft')
          .map(([value, label]) => ({ value, label }))} />}
    </form>
  </Modal>;
}
