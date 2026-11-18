'use client';

import { useState } from 'react';
import { Button, Size, Table, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { customTypes } from '@/lib/hrm/custom-fields';
import type { FieldDefinition } from '@/lib/hrm/model';
import { CustomFieldDialog } from './custom-field-dialog';

export function FunnelFields({ funnelId }: { funnelId: string }) {
  const { state } = useHrm();
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ initial?: FieldDefinition } | null>(null);
  const funnel = state.funnels.find(item => item.id === funnelId);
  const rows = (funnel?.bindings ?? []).flatMap(binding => {
    const definition = state.definitions[binding.fieldId];
    return binding.enabled && definition && !definition.retired ? [{ ...definition, required: binding.required, stageTitle: funnel!.stages.find(stage => stage.id === binding.fromStageId)?.title ?? (binding.fromStageId ? 'Этап удалён' : 'Без этапа') }] : [];
  }).filter(field => field.label.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  type Row = (typeof rows)[number];
  const columns: ColumnDef<Row>[] = [
    { accessorKey: 'label', header: 'Поле' },
    { id: 'type', header: 'Тип', cell: ({ row }) => customTypes.find(type => type.value === row.original.type)?.label ?? row.original.type },
    { id: 'scope', header: 'Область', cell: ({ row }) => row.original.scope === 'candidate' ? 'Общие данные кандидата' : 'Участие в этой воронке' },
    { accessorKey: 'stageTitle', header: 'Доступно с этапа' },
    { id: 'required', header: 'Обязательное', cell: ({ row }) => row.original.required ? 'Да' : 'Нет' },
  ];
  return <>
    <Table className="lab-leads-table" aria-label="Поля воронки" data={rows} columns={columns} getRowId={field => field.id}
      showToolbar stickyHeader striped enableColumnFilters={false} enableGlobalFilter={false}
      toolbarProps={{ showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск полей', topSlot: <Button size={Size.Sm} iconLeft={Plus} onClick={() => setForm({})}>Добавить поле</Button> }}
      rowActions={row => row.original.source === 'custom' ? [{ value: 'edit', label: 'Настроить поле', onClick: () => setForm({ initial: state.definitions[row.original.id] }) }] : []} />
    {form && <CustomFieldDialog funnelId={funnelId} initial={form.initial} onClose={() => setForm(null)} />}
  </>;
}
