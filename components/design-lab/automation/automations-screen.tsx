'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Color, Input, Modal, Size, Table, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { createAutomation, type Automation } from '@/lib/automation/model';
import { cloneAutomation } from '@/lib/automation/clone';
import { saveAutomation } from '@/lib/automation/storage';
import { automationEditorHref } from '../navigation';

/** Funnel context is fixed by the CRUD row, never selected inside the builder. */
export function FunnelAutomationsDialog({ funnelId, onClose }: { funnelId: string; onClose: () => void }) {
  const { state, transact } = useHrm();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ process: Automation; expected: string | null } | null>(null);
  const [error, setError] = useState('');
  const funnel = state.funnels.find(funnel => funnel.id === funnelId);
  const rows = (funnel?.automations ?? []).filter(process => process.name.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  function open(process: Automation) { onClose(); router.push(automationEditorHref(funnelId, process.id)); }
  function copy(process: Automation) { const next = cloneAutomation(process); next.name += ' (копия)'; setForm({ process: next, expected: null }); setError(''); }
  const columns: ColumnDef<Automation>[] = [
    { accessorKey: 'name', header: 'Автоматизация', cell: ({ row }) => <Link className="lab-candidate-link" href={automationEditorHref(funnelId, row.original.id)}>{row.original.name}</Link> },
    { id: 'status', header: 'Статус', cell: ({ row }) => row.original.published ? 'Опубликована' : 'Черновик' },
  ];
  function save() {
    if (!form) return;
    try {
      if (!form.process.name.trim()) throw new Error('Введите название автоматизации.');
      const next = { ...form.process, name: form.process.name.trim() };
      transact(state => saveAutomation(state, funnelId, next, form.expected));
      setForm(null); setError('');
    } catch (cause) { setError((cause as Error).message); }
  }
  return <>
    <Modal open title="Автоматизации воронки" subtitle={funnel?.title} onOpenChange={isOpen => { if (!isOpen) onClose(); }}>
      <div className="fb-automations-list">
        <Table aria-label="Автоматизации выбранной воронки" data={rows} columns={columns} getRowId={process => process.id}
          showToolbar striped stickyHeader enableColumnFilters={false} enableGlobalFilter={false}
          toolbarProps={{ showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск автоматизаций', topSlot: <Button size={Size.Sm} iconLeft={Plus} onClick={() => { setForm({ process: { ...createAutomation(), name: funnel?.title ?? 'Новая автоматизация' }, expected: null }); setError(''); }}>Создать автоматизацию</Button> }}
          rowActions={row => [
            { value: 'open', label: 'Открыть конструктор', onClick: () => open(row.original) },
            { value: 'rename', label: 'Переименовать', onClick: () => { setForm({ process: structuredClone(row.original), expected: JSON.stringify(row.original) }); setError(''); } },
            { value: 'copy', label: 'Копировать', onClick: () => copy(row.original) },
          ]} />
      </div>
    </Modal>
    {form && <Modal open title={form.expected ? 'Название автоматизации' : 'Создать автоматизацию'} onOpenChange={open => { if (!open) setForm(null); }} bottomSlot={<div className="lab-actions"><Button type={Type.Ghost} onClick={() => setForm(null)}>Отмена</Button><Button onClick={save}>Сохранить</Button></div>}>
      <Input label="Название автоматизации" value={form.process.name} maxLength={100} onChange={event => setForm({ ...form, process: { ...form.process, name: event.target.value } })} />
      {error && <Alert title={error} type={Color.Danger} role="alert" />}
    </Modal>}
  </>;
}
