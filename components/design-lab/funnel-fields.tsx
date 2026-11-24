'use client';

import { useState } from 'react';
import { Button, Color, Modal, Size, Table, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { showNotification } from '@/components/hrm/show-notification';
import { funnelTemplates, setFunnelTemplate } from '@/lib/hrm/funnels';
import { funnelConfiguredFields } from '@/lib/hrm/compat';
import { customTypes } from '@/lib/hrm/custom-fields';
import type { FieldDefinition, FunnelConfig } from '@/lib/hrm/model';
import { CustomFieldDialog } from './custom-field-dialog';
import { Choice } from './kit-field';

const inheritedTypeNames = { masked: 'Строка с маской', choice: 'Одиночный выбор', comment: 'Комментарий', repeat: 'Повторяемые записи' };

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
  const funnel = state.funnels.find(item => item.id === funnelId);
  const rows = (funnel ? funnelConfiguredFields(state, funnel) : []).map(({ definition }) => definition)
    .filter(field => field.label.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  type Row = (typeof rows)[number];
  const columns: ColumnDef<Row>[] = [
    { accessorKey: 'label', header: 'Поле' },
    { id: 'type', header: 'Тип', cell: ({ row }) => customTypes.find(type => type.value === row.original.type)?.label ?? inheritedTypeNames[row.original.type as keyof typeof inheritedTypeNames] ?? row.original.type },
    { id: 'scope', header: 'Область', cell: ({ row }) => row.original.scope === 'candidate' ? 'Общие данные кандидата' : 'Участие в этой воронке' },
  ];
  return <>
    <Table className="lab-leads-table" aria-label="Поля воронки" data={rows} columns={columns} getRowId={field => field.id}
      showToolbar stickyHeader striped enableColumnFilters={false} enableGlobalFilter={false}
      toolbarProps={{ showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск полей', topSlot: <div className="lab-actions">
        <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} disabled={!funnel || funnel.archived}
          onClick={() => setShowTemplate(true)}>Шаблон карточки кандидата</Button>
        <Button size={Size.Sm} iconLeft={Plus} onClick={() => setForm({})}>Добавить поле</Button>
      </div> }}
      rowActions={row => row.original.source === 'custom'
        ? [{ value: 'edit', label: 'Настроить поле', onClick: () => setForm({ initial: row.original }) }]
        : []} />
    {funnel && showTemplate && <CandidateTemplateDialog funnel={funnel} onClose={() => setShowTemplate(false)} />}
    {form && <CustomFieldDialog funnelId={funnelId} initial={form.initial} onClose={() => setForm(null)} />}
  </>;
}
