'use client';

import { showNotification } from '@/components/hrm/show-notification';
import { useState, type FormEvent } from 'react';
import { Button, Color, Input, Modal, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS } from '@/lib/hrm/programs';
import { FUNNEL_DESCRIPTION_LIMIT, FUNNEL_TITLE_LIMIT, funnelTemplates, funnelTitleError, saveFunnel, funnelStatus, funnelStatusOptions, type FunnelStatus } from '@/lib/hrm/funnels';
import { demoCandidateTemplateId } from '@/lib/hrm/demo-funnels';
import type { FunnelConfig } from '@/lib/hrm/model';
import { transferFunnelLeads, type FunnelTransferPlan } from '@/lib/hrm/transfer';
import { Choice } from './kit-field';
import { FunnelStatusConfirmation } from './funnel-status-confirmation';

const projectOptions = HRM_PROGRAMS.map(project => ({ value: project.id, label: project.title }));

export function FunnelDetailsDialog({ funnel, initialProject, onClose, onSaved }: {
  funnel?: FunnelConfig; initialProject: string; onClose: () => void; onSaved: (message: string, id: string) => void;
}) {
  const { state, transact } = useHrm();
  const [status, setStatus] = useState<FunnelStatus>(funnel ? funnelStatus(funnel) : 'draft');
  const [title, setTitle] = useState(funnel?.title ?? '');
  const [description, setDescription] = useState(funnel?.description ?? '');
  const [project, setProject] = useState(funnel?.programId ?? (projectOptions.some(option => option.value === initialProject) ? initialProject : DEFAULT_PROGRAM_ID));
  const [templateId, setTemplateId] = useState(funnel?.templateId ?? demoCandidateTemplateId(project));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const titleError = submitted ? funnelTitleError(title) : '';
  const heading = funnel ? 'Редактировать воронку' : 'Создать воронку';
  const templateOptions = funnelTemplates(state, project).map(card => ({ value: card.id, label: card.title }));
  if (funnel?.programId === project && !templateOptions.some(option => option.value === funnel.templateId)) {
    const savedTemplate = state.templates.find(card => card.id === funnel.templateId);
    if (savedTemplate) templateOptions.unshift({ value: savedTemplate.id, label: savedTemplate.title });
  }

  function save(transfer?: FunnelTransferPlan) {
    const changedStatus = funnel && status !== funnelStatus(funnel) ? status : undefined;
    let savedId = '';
    let leadCount = 0;
    transact(state => {
      if (transfer && funnel) transferFunnelLeads(state, funnel.id, transfer);
      savedId = saveFunnel(state, { title, description, status: changedStatus, templateId }, project, funnel?.id).id;
      if (!funnel) leadCount = Object.values(state.leads).filter(lead => lead.funnelId === savedId).length;
    });
    onSaved(funnel ? 'Изменения сохранены.' : `Воронка создана. Добавлено лидов: ${leadCount}.`, savedId);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (funnelTitleError(title)) return;
    if (funnel && status !== funnelStatus(funnel)) {
      setConfirming(true);
      return;
    }
    try {
      save();
    } catch (cause) {
      showNotification((cause as Error).message, 'error');
    }
  }

  if (confirming && funnel) return <FunnelStatusConfirmation id={funnel.id} status={status}
    onCancel={() => setConfirming(false)} onConfirm={save} />;

  return <Modal open size={Size.Sm} {...{ ariaLabel: heading }}
    title={<Text variant="h4" weight="bold">{heading}</Text>}
    onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} htmlType="submit" form="funnel-details">{funnel ? 'Сохранить' : 'Создать'}</Button>
    </div>}>
    <form id="funnel-details" className="lab-stack" onSubmit={submit} noValidate>
      <Input label="Название воронки" required autoFocus value={title} maxLength={FUNNEL_TITLE_LIMIT}
        error={!!titleError} hintError={titleError || undefined} onChange={event => setTitle(event.target.value)} />
      <TextArea label="Описание" value={description} rows={4} inputClassName="lab-funnel-description" maxLength={FUNNEL_DESCRIPTION_LIMIT}
        onChange={event => setDescription(event.target.value)} />
      <div className="lab-funnel-details-selects">
      <Choice label="Процесс" value={project} options={projectOptions} onChange={id => {
        setProject(id);
        setTemplateId(demoCandidateTemplateId(id));
      }} />
      <Choice label="Шаблон карточки кандидата" value={templateId} options={templateOptions} onChange={setTemplateId} />
      {funnel && <Choice label="Статус" value={status} onChange={value => setStatus(value as FunnelStatus)}
        options={funnelStatusOptions(funnel)} />}
      </div>
    </form>
  </Modal>;
}
