'use client';

import { useState } from 'react';
import { Button, CheckBox, Color, Modal, Size, Table, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { showNotification } from '@/components/hrm/show-notification';
import { configureField } from '@/lib/hrm/commands';
import { funnelTemplates, setFunnelTemplate } from '@/lib/hrm/funnels';
import { funnelFieldBindings } from '@/lib/hrm/compat';
import { customTypes } from '@/lib/hrm/custom-fields';
import type { FieldBinding, FieldDefinition, FunnelConfig } from '@/lib/hrm/model';
import { CustomFieldDialog } from './custom-field-dialog';
import { Choice } from './kit-field';

const inheritedTypeNames = { masked: 'Строка с маской', choice: 'Одиночный выбор', comment: 'Комментарий', repeat: 'Повторяемые записи' };

function FieldAvailability({ funnel, field, binding, onClose }: {
  funnel: FunnelConfig; field: FieldDefinition; binding: FieldBinding; onClose: () => void;
}) {
  const { transact } = useHrm();
  const [stage, setStage] = useState(binding.fromStageId || funnel.startStageId);
  const [required, setRequired] = useState(binding.required);
  return <Modal open size={Size.Sm} title={field.label} onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} disabled={!stage} onClick={() => {
        try {
          transact(state => configureField(state, funnel.id, field.id, stage, required));
          onClose();
        } catch (error) { showNotification((error as Error).message, 'error'); }
      }}>Сохранить</Button>
    </div>}>
    <div className="lab-stack">
      <Choice label="Доступно с этапа" value={stage} options={funnel.stages.filter(item => !item.archiveStage)
        .map(item => ({ value: item.id, label: item.title }))} onChange={setStage} />
      <CheckBox label="Обязательное поле" checked={required} onChange={event => setRequired(event.target.checked)} />
    </div>
  </Modal>;
}

function CandidateTemplateDialog({ funnel, onClose }: { funnel: FunnelConfig; onClose: () => void }) {
  const { state, transact } = useHrm();
  const [templateId, setTemplateId] = useState(funnel.templateId);
  const [error, setError] = useState('');
  const options = funnelTemplates(state, funnel.programId).map(card => ({ value: card.id, label: card.title }));
  const current = state.templates.find(card => card.id === funnel.templateId);
  if (current && !options.some(option => option.value === current.id)) options.unshift({ value: current.id, label: current.title });

  function save() {
    try {
      transact(next => setFunnelTemplate(next, funnel.id, templateId));
      onClose();
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return <Modal open size={Size.Sm} title="Шаблон карточки кандидата" onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} disabled={templateId === funnel.templateId} onClick={save}>Сохранить</Button>
    </div>}>
    <div className="lab-stack">
      <Choice label="Шаблон карточки кандидата" value={templateId} options={options}
        onChange={value => { setTemplateId(value); setError(''); }} />
      {error && <p className="lab-field-error" role="alert">{error}</p>}
    </div>
  </Modal>;
}

export function FunnelFields({ funnelId }: { funnelId: string }) {
  const { state } = useHrm();
  const [query, setQuery] = useState('');
  const [showTemplate, setShowTemplate] = useState(false);
  const [form, setForm] = useState<{ initial?: FieldDefinition } | null>(null);
  const [availability, setAvailability] = useState<FieldBinding | null>(null);
  const funnel = state.funnels.find(item => item.id === funnelId);
  const rows = (funnel ? funnelFieldBindings(state, funnel) : []).flatMap(binding => {
    const definition = state.definitions[binding.fieldId];
    return binding.enabled && definition && !definition.retired ? [{ ...definition, binding, required: binding.required, stageTitle: funnel!.stages.find(stage => stage.id === binding.fromStageId)?.title ?? (binding.fromStageId ? 'Этап удалён' : 'С начала воронки') }] : [];
  }).filter(field => field.label.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  type Row = (typeof rows)[number];
  const columns: ColumnDef<Row>[] = [
    { accessorKey: 'label', header: 'Поле' },
    { id: 'type', header: 'Тип', cell: ({ row }) => customTypes.find(type => type.value === row.original.type)?.label ?? inheritedTypeNames[row.original.type as keyof typeof inheritedTypeNames] ?? row.original.type },
    { id: 'scope', header: 'Область', cell: ({ row }) => row.original.scope === 'candidate' ? 'Общие данные кандидата' : 'Участие в этой воронке' },
    { accessorKey: 'stageTitle', header: 'Доступно с этапа' },
    { id: 'required', header: 'Обязательное', cell: ({ row }) => row.original.required ? 'Да' : 'Нет' },
  ];
  return <>
    <Table className="lab-leads-table" aria-label="Поля воронки" data={rows} columns={columns} getRowId={field => field.id}
      showToolbar stickyHeader striped enableColumnFilters={false} enableGlobalFilter={false}
      toolbarProps={{ showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск полей', topSlot: <div className="lab-actions">
        <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} disabled={!funnel || funnel.archived}
          onClick={() => setShowTemplate(true)}>Шаблон карточки кандидата</Button>
        <Button size={Size.Sm} iconLeft={Plus} onClick={() => setForm({})}>Добавить поле</Button>
      </div> }}
      rowActions={row => [
        { value: 'availability', label: 'Доступность и обязательность', onClick: () => setAvailability(row.original.binding) },
        ...(row.original.source === 'custom' ? [{ value: 'edit', label: 'Настроить поле', onClick: () => setForm({ initial: state.definitions[row.original.id] }) }] : []),
      ]} />
    {funnel && showTemplate && <CandidateTemplateDialog funnel={funnel} onClose={() => setShowTemplate(false)} />}
    {form && <CustomFieldDialog funnelId={funnelId} initial={form.initial} onClose={() => setForm(null)} />}
    {funnel && availability && state.definitions[availability.fieldId] && <FieldAvailability
      funnel={funnel} field={state.definitions[availability.fieldId]} binding={availability} onClose={() => setAvailability(null)} />}
  </>;
}
