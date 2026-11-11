'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Color, Input, Modal, Size, Table, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { isExtraDemoFunnel } from '@/lib/hrm/seed';
import { createAutomation, type Automation } from '@/lib/automation/model';
import { saveAutomation } from '@/lib/automation/storage';
import { Choice } from '../kit-field';
import { automationEditorHref } from '../navigation';

type ProcessRow = { id: string; funnelId: string; funnel: string; process: Automation };

export function AutomationsScreen() {
  const { state, transact } = useHrm();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [funnelFilter, setFunnelFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [funnelId, setFunnelId] = useState('');
  const [error, setError] = useState('');
  const funnels = funnelCatalog(state).filter(funnel => !isExtraDemoFunnel(funnel));
  const rows: ProcessRow[] = funnels.flatMap(funnel => (funnel.automations ?? []).map(process => ({
    id: `${funnel.id}:${process.id}`, funnelId: funnel.id, funnel: funnel.title, process,
  })));
  const search = query.trim().toLocaleLowerCase('ru-RU');
  const visible = rows.filter(row => (!funnelFilter || row.funnelId === funnelFilter)
    && `${row.process.name} ${row.funnel}`.toLocaleLowerCase('ru-RU').includes(search));
  const options = funnels.map(funnel => ({ value: funnel.id, label: funnel.title }));
  const columns: ColumnDef<ProcessRow>[] = [
    { id: 'name', accessorFn: row => row.process.name, header: 'Автоматизация', cell: ({ row }) =>
      <Link className="lab-candidate-link" href={automationEditorHref(row.original.funnelId, row.original.process.id)}>{row.original.process.name}</Link> },
    { accessorKey: 'funnel', header: 'Воронка' },
    { id: 'status', header: 'Статус', cell: ({ row }) => row.original.process.published ? 'Опубликована' : 'Черновик' },
    { id: 'nodes', header: 'Блоки', cell: ({ row }) => row.original.process.nodes.length },
  ];

  function create() {
    setError('');
    try {
      if (!name.trim()) throw new Error('Введите название автоматизации.');
      if (!funnelId) throw new Error('Выберите воронку.');
      const process = { ...createAutomation(), name: name.trim() };
      transact(next => saveAutomation(next, funnelId, process, null));
      setCreating(false);
      router.push(automationEditorHref(funnelId, process.id));
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return <>
    <Table className="lab-leads-table" aria-label="Автоматизация" data={visible} columns={columns}
      getRowId={row => row.id} stickyHeader striped enableColumnFilters={false} enableGlobalFilter={false}
      toolbarProps={{
        showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск автоматизаций',
        middleSlot: <Choice label="Воронка" value={funnelFilter} options={[{ value: '', label: 'Все воронки' }, ...options]} onChange={setFunnelFilter} size={Size.Sm} />,
        topSlot: <div className="lab-actions"><Button size={Size.Sm} iconLeft={Plus} onClick={() => {
          setName(''); setFunnelId(funnelFilter); setError(''); setCreating(true);
        }}>Создать автоматизацию</Button></div>,
      }}
      rowActions={row => [{ value: 'open', label: 'Открыть конструктор', onClick: () => router.push(automationEditorHref(row.original.funnelId, row.original.process.id)) }]} />
    {creating && <Modal open title="Создать автоматизацию" size={Size.Md} onOpenChange={setCreating}
      bottomSlot={<div className="lab-actions"><Button type={Type.Ghost} onClick={() => setCreating(false)}>Отмена</Button><Button htmlType="submit" form="create-automation">Создать</Button></div>}>
      <form id="create-automation" className="lab-stack" onSubmit={event => { event.preventDefault(); create(); }}>
        <Input label="Название автоматизации" value={name} maxLength={100} onChange={event => setName(event.target.value)} />
        <Choice label="Воронка" value={funnelId} options={options} onChange={setFunnelId} />
        {error && <Alert title={error} type={Color.Danger} role="alert" />}
      </form>
    </Modal>}
  </>;
}
