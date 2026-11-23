'use client';
import { showNotification } from '@/components/hrm/show-notification';
import { useState } from 'react';
import { AccordionBlock, BlockVariant, Button, Card, Color, Input, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { candidateCardFields, projectLead } from '@/lib/hrm/selectors';
import { importProjection, setField } from '@/lib/hrm/commands';
import { completeTask, runStatuses } from '@/lib/automation/live';
import { readField, validateFieldValue } from '@/lib/hrm/custom-fields';
import { removeFile } from '@/lib/hrm/files';
import type { FieldDefinition, StoredFile } from '@/lib/hrm/model';
import { CustomFieldDialog } from './custom-field-dialog';
import { DateTimeField, FieldValueEditor } from './field-value-editor';
import { Choice } from './kit-field';
import { joinProgress } from '@/lib/automation/runtime';

export function CandidateDialog({ leadId, onClose }: { leadId: number; onClose: () => void }) {
  const { state, transact, getState } = useHrm();
  const [selectedId, setSelectedId] = useState(leadId);
  const [draft, setDraft] = useState<Record<string, unknown>>({}); const [basic, setBasic] = useState<Record<string, string>>({});
  const [fieldIssue, setFieldIssue] = useState<{ field: string; message: string } | null>(null);
  const [fieldForm, setFieldForm] = useState<{ initial?: FieldDefinition } | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const record = state.leads[selectedId]; const lead = record && projectLead(state, record);
  const readonly = !record?.active || !!record?.technical;
  const sections = record ? candidateCardFields(state, record) : [];
  const fields = sections.flatMap(section => section.fields);
  const fieldKeys = new Set(fields.map(item => item.definition.key));
  const fallbackFields = [['name', 'ФИО'], ['phone', 'Телефон'], ['email', 'Email'], ['telegram', 'Telegram'], ['city', 'Город'], ['source', 'Источник']]
    .filter(([key]) => !fieldKeys.has(key));
  const runs = Object.values(state.runs ?? {}).filter(run => run.leadId === selectedId);
  const tasks = Object.values(state.tasks ?? {}).filter(task => task.leadId === selectedId);
  const participants = Object.values(state.leads).filter(item => item.candidateId === record?.candidateId);
  const task = state.tasks?.[taskId ?? ''];
  async function save() {
    const removed: StoredFile[] = [];
    let invalidField: string | undefined;
    try {
      if (!record || !lead) throw new Error('Лид не найден.');
      transact(next => {
        const current = next.leads[selectedId];
        if (Object.keys(basic).length) {
          if (basic.name !== undefined && !basic.name.trim()) {
            invalidField = 'name';
            throw new Error('Введите ФИО.');
          }
          if (basic.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(basic.email)) {
            invalidField = 'email';
            throw new Error('Введите корректный email.');
          }
          importProjection(next, { id: current.id, ...basic });
        }
        for (const item of fields) {
          const { definition } = item;
          if (!Object.hasOwn(draft, definition.id)) continue;
          const value = draft[definition.id];
          const issue = definition.key === 'name' && !String(value ?? '').trim() ? 'Введите ФИО.'
            : definition.key === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value)) ? 'Введите корректный email.'
              : validateFieldValue(definition, value, item.required);
          if (issue) {
            invalidField = item.definition.id;
            throw new Error(issue);
          }
          if (item.definition.type === 'file') {
            const old = readField(next, current, item.definition.id);
            const files = Array.isArray(old) ? old as StoredFile[] : old && typeof old === 'object' && 'id' in old ? [old as StoredFile] : [];
            const kept = Array.isArray(value) ? value as StoredFile[] : value && typeof value === 'object' && 'id' in value ? [value as StoredFile] : [];
            removed.push(...files.filter(file => !kept.some(item => item.id === file.id)));
          }
          setField(next, selectedId, item.definition.id, value);
        }
      });
      setDraft({}); setBasic({}); setFieldIssue(null); showNotification('Данные сохранены.', 'success');
      for (const file of removed) {
        const current = getState(); const referenced = [...Object.values(current.candidates), ...Object.values(current.leads)].some(owner => Object.values(owner.values).some(value => JSON.stringify(value.value).includes(file.id))) || Object.values(current.leads).some(lead => JSON.stringify(lead.snapshot ?? {}).includes(file.id));
        if (!referenced) await removeFile(file.id);
      }
    } catch (cause) {
      const message = (cause as Error).message;
      if (invalidField) setFieldIssue({ field: invalidField, message });
      else showNotification(message, 'error');
    }
  }
  return <><Modal open size={Size.Md} title={lead ? `${lead.name || 'Кандидат'} · №${selectedId}` : 'Лид не найден'} onOpenChange={open => { if (!open) onClose(); }} bottomSlot={<div className="lab-actions"><Button type={Type.Flat} color={Color.Secondary} onClick={onClose}>Закрыть</Button>{!readonly && <Button onClick={save} disabled={!Object.keys(draft).length && !Object.keys(basic).length}>Сохранить изменения</Button>}</div>}>
    {lead && <div className="lab-candidate lab-stack">
      <Choice label="Участие кандидата" value={String(selectedId)} options={participants.map(item => ({ value: String(item.id), label: `${state.funnels.find(funnel => funnel.id === item.funnelId)?.title} · №${item.id}${item.active ? ' · активное' : ' · архив'}` }))} onChange={id => { setSelectedId(Number(id)); setBasic({}); setDraft({}); setFieldIssue(null); }} />
      {readonly && <Text>Участие доступно для просмотра. Действия архива и восстановления доступны в списке лидов.</Text>}
      <Text>Этап: {lead.stage} · Ответственный: {lead.owner || 'Не назначен'}</Text>
      {record?.rejectionReason && <Text>Причина отказа: {record.rejectionReason}</Text>}
      {sections.map((section, index) => <AccordionBlock key={`${selectedId}:${index}`} title={section.title}
        variant={BlockVariant.Secondary} defaultOpen={index === 0} size={Size.Sm}>
        <div className="lab-stack">{section.fields.map(item => <div className="lab-stack" key={item.definition.id}>
          <FieldValueEditor definition={{ ...item.definition, required: item.required }} state={state}
            value={Object.hasOwn(draft, item.definition.id) ? draft[item.definition.id] : item.value}
            disabled={item.readOnly} error={fieldIssue?.field === item.definition.id ? fieldIssue.message : undefined}
            onChange={value => {
              setDraft(current => ({ ...current, [item.definition.id]: value }));
              if (fieldIssue?.field === item.definition.id) setFieldIssue(null);
            }} />
          {!readonly && item.definition.source === 'custom' && <div className="lab-actions">
            <Button size={Size.Xs} type={Type.Ghost} onClick={() => setFieldForm({ initial: item.definition })}>Настроить поле</Button>
          </div>}
        </div>)}</div>
      </AccordionBlock>)}
      {!!fallbackFields.length && <AccordionBlock key={`${selectedId}:basic`} title="Основные данные" variant={BlockVariant.Secondary} defaultOpen={!sections.length} size={Size.Sm}>
        <div className="lab-field-grid">{fallbackFields.map(([key, label]) => <Input key={key} label={label}
          value={basic[key] ?? String((lead as unknown as Record<string, unknown>)[key] ?? '')}
          disabled={readonly || lead.confirmedFields?.includes(key)} error={fieldIssue?.field === key}
          hintError={fieldIssue?.field === key ? fieldIssue.message : undefined}
          onChange={event => {
            setBasic(current => ({ ...current, [key]: event.target.value }));
            if (fieldIssue?.field === key) setFieldIssue(null);
          }} />)}</div>
      </AccordionBlock>}
      {!readonly && <div className="lab-actions"><Button size={Size.Sm} type={Type.Flat} onClick={() => setFieldForm({})}>Добавить поле</Button></div>}
      <Text as="h2" variant="h4">Задачи · {tasks.length}</Text>
      {tasks.map(item => <Card className="lab-task" size={Size.Xs} key={item.id}><div className="lab-actions"><Text weight="bold">{item.title}{item.important ? ' · Важная' : ''}</Text><Text>{item.status === 'completed' ? 'Завершена' : 'Открыта'}</Text></div><Text>{item.description}</Text><Text>Исполнитель: {item.assignee} · Постановщик: {item.creator}</Text>{item.deadline && <Text>Крайний срок: {new Date(item.deadline).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}</Text>}<div className="lab-actions"><Button type={Type.Ghost} size={Size.Sm} onClick={() => setTaskId(item.id)}>Подробнее</Button><Button size={Size.Sm} disabled={readonly || item.status === 'completed'} onClick={() => { try { transact(next => completeTask(next, item.id)); } catch (cause) { showNotification((cause as Error).message, 'error'); } }}>Завершить задачу</Button></div></Card>)}
      <Text as="h2" variant="h4">Запуски процессов · {runs.length}</Text>{runs.map(run => <Card className="lab-task" size={Size.Xs} key={run.id}><Text weight="bold">{run.simulation.process.name} · {runStatuses[run.simulation.status]}</Text><Text variant="c2">Запуск {run.id}</Text>{run.simulation.pending.map(item => <Text key={item.id}>{item.message}</Text>)}{['running', 'waiting'].includes(run.simulation.status) && run.simulation.process.nodes.filter(node => node.kind === 'parallel-join').map(node => { const progress = joinProgress(run.simulation, node.id); return progress ? <Text key={node.id}>{node.title} · {progress}</Text> : null; })}{run.simulation.log.map(entry => <Text key={entry.step}>{entry.step}. {entry.message}</Text>)}</Card>)}
    </div>}
  </Modal>
  {fieldForm && record && <CustomFieldDialog funnelId={record.funnelId} initial={fieldForm.initial} onClose={() => setFieldForm(null)} />}
  {task && <Modal open size={Size.Sm} className="lab-compact-form" title={task.title} onOpenChange={open => { if (!open) setTaskId(null); }}><div className="lab-stack"><Text>{task.description}</Text><Text>Постановщик: {task.creator}</Text><Text>Исполнитель: {task.assignee}</Text><Text>Начало: {task.startsAt ? new Date(task.startsAt).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) : 'Не задано'}</Text><Text>Окончание: {task.endsAt ? new Date(task.endsAt).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) : 'Не задано'}</Text><Text>План: {Math.floor(task.plannedMinutes / 60)} ч {task.plannedMinutes % 60} мин</Text><Text>Теги: {task.tags.join(', ') || 'Не заданы'}</Text><Text>Важность: {task.important ? 'Важная' : 'Обычная'}</Text>{task.allowDeadlineChange && task.status === 'open' && !readonly ? <DateTimeField label="Крайний срок" value={task.deadline} onChange={deadline => { try { transact(next => { next.tasks![task.id].deadline = deadline || undefined; }); } catch (cause) { showNotification((cause as Error).message, 'error'); } }} /> : <Text>Крайний срок: {task.deadline ? new Date(task.deadline).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' }) : 'Не задан'}</Text>}<Text variant="c2">Лид №{task.leadId} · Запуск {task.runId}</Text></div></Modal>}
  </>;
}
