'use client';

import { useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, FieldHint, Input, Modal, Size, Table, Text, TextColor, TextVariant, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { createAutomation, type Automation } from '@/lib/automation/model';
import { cloneAutomation } from '@/lib/automation/clone';
import { saveAutomation } from '@/lib/automation/storage';
import { automationEditorHref } from '../navigation';
import './styles.css';

/** Funnel context is fixed by the CRUD row, never selected inside the builder. */
export function FunnelAutomationsDialog({ funnelId, onClose }: { funnelId: string; onClose: () => void }) {
  const { state, transact } = useHrm();
  const router = useRouter();
  const formId = useId();
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ process: Automation; expected: string | null } | null>(null);
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const funnel = state.funnels.find(funnel => funnel.id === funnelId);
  const rows = (funnel?.automations ?? []).filter(process => process.name.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  function open(process: Automation) { onClose(); router.push(automationEditorHref(funnelId, process.id)); }
  function copy(process: Automation) { const next = cloneAutomation(process); next.name += ' (копия)'; setForm({ process: next, expected: null }); setError(''); setNameError(''); }
  const columns: ColumnDef<Automation>[] = [
    { accessorKey: 'name', header: 'Автоматизация', cell: ({ row }) => <Link className="lab-candidate-link" href={automationEditorHref(funnelId, row.original.id)}>{row.original.name}</Link> },
    { id: 'status', header: 'Статус', cell: ({ row }) => row.original.published ? 'Опубликована' : 'Черновик' },
  ];
  function closeForm() {
    setForm(null);
    setError('');
    setNameError('');
  }
  function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!form) return;
    const trimmed = form.process.name.trim();
    if (!trimmed) {
      setNameError('Введите название автоматизации.');
      setError('');
      return;
    }
    try {
      const next = { ...form.process, name: trimmed };
      transact(state => saveAutomation(state, funnelId, next, form.expected));
      closeForm();
    } catch (cause) {
      setNameError('');
      setError((cause as Error).message);
    }
  }
  return <>
    <Modal open size={Size.Sm} title="Автоматизации воронки" subtitle={funnel?.title} onOpenChange={isOpen => { if (!isOpen) onClose(); }}>
      <div className="fb-automations-list">
        <Table aria-label="Автоматизации выбранной воронки" data={rows} columns={columns} getRowId={process => process.id}
          showToolbar striped stickyHeader enableColumnFilters={false} enableGlobalFilter={false}
          toolbarProps={{ showSearch: true, searchValue: query, onSearchChange: setQuery, searchPlaceholder: 'Поиск автоматизаций', topSlot: <Button size={Size.Sm} iconLeft={Plus} onClick={() => { setForm({ process: { ...createAutomation(), name: funnel?.title ?? 'Новая автоматизация' }, expected: null }); setError(''); setNameError(''); }}>Создать автоматизацию</Button> }}
          rowActions={row => [
            { value: 'open', label: 'Открыть конструктор', onClick: () => open(row.original) },
            { value: 'rename', label: 'Переименовать', onClick: () => { setForm({ process: structuredClone(row.original), expected: JSON.stringify(row.original) }); setError(''); setNameError(''); } },
            { value: 'copy', label: 'Копировать', onClick: () => copy(row.original) },
          ]} />
      </div>
    </Modal>
    {form && (
      <Modal
        open
        size={Size.Xs}
        title={form.expected ? 'Переименовать автоматизацию' : 'Создать автоматизацию'}
        subtitle={funnel?.title}
        onOpenChange={open => { if (!open) closeForm(); }}
        bottomSlot={
          <div className="bp-modal-footer">
            <Button size={Size.Sm} type={Type.Flat} onClick={closeForm}>Отмена</Button>
            <Button size={Size.Sm} type={Type.Fill} htmlType="submit" form={formId}>Сохранить</Button>
          </div>
        }
      >
        <form id={formId} className="bp-modal-form" noValidate onSubmit={save}>
          <Input
            size={Size.Sm}
            label="Название автоматизации"
            value={form.process.name}
            maxLength={100}
            required
            autoFocus
            error={!!nameError}
            hintError={nameError || undefined}
            onChange={event => {
              setForm({ ...form, process: { ...form.process, name: event.target.value } });
              if (nameError) setNameError('');
              if (error) setError('');
            }}
          />
          {error && (
            <FieldHint size={Size.Sm} error>
              <Text as="span" role="alert" variant={TextVariant.B3} color={TextColor.Danger}>{error}</Text>
            </FieldHint>
          )}
        </form>
      </Modal>
    )}
  </>;
}
