'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, ButtonDrop, Chips, Color, Counter, CounterVariant, SearchAutocomplete, Size, Table, Text, Type, type ColumnDef, type SortingState } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { useHrmProgram } from '@/components/hrm/hr-program';
import { changeFunnelStatus, duplicateFunnel, funnelStatus, funnelStatuses, type FunnelStatus } from '@/lib/hrm/funnels';
import type { FunnelConfig } from '@/lib/hrm/model';
import { isExtraDemoFunnel } from '@/lib/hrm/seed';
import { transferFunnelLeads, type FunnelTransferPlan } from '@/lib/hrm/transfer';
import { HRM_PROGRAMS } from '@/lib/hrm/programs';
import { FunnelDetailsDialog } from './funnel-details-dialog';
import { FunnelTransferDialog } from './funnel-transfer-dialog';
import { FunnelStatusCell } from './funnel-status-cell';
import { FunnelStatusConfirmation } from './funnel-status-confirmation';
import { FilterSelect } from './filter-select';
import { funnelEditorHref } from './navigation';
import { FunnelAutomationsDialog } from './automation/automations-screen';

type Filters = { project: string; status: string };
const defaultFilters: Filters = { project: '', status: '' };
const projectOptions = HRM_PROGRAMS.map(project => ({ value: project.id, label: project.title }));
const statusOptions = Object.entries(funnelStatuses).map(([value, label]) => ({ value, label }));
const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });
const dateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow' });
const normalize = (value: string) => value.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');


export function FunnelsScreen() {
  const { state, transact } = useHrm();
  const [program] = useHrmProgram();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(defaultFilters);
  const [filterDraft, setFilterDraft] = useState<Filters | null>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'updatedAt', desc: true }]);
  const [dialog, setDialog] = useState<{ funnel?: FunnelConfig } | null>(null);
  const [automationsFunnelId, setAutomationsFunnelId] = useState<string | null>(null);
  const [transferSource, setTransferSource] = useState<FunnelConfig | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{ id: string; status: FunnelStatus } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 10000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const funnels = useMemo(() => state.funnels.filter(funnel => !isExtraDemoFunnel(funnel)), [state.funnels]);
  const leadCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lead of Object.values(state.leads)) counts.set(lead.funnelId, (counts.get(lead.funnelId) ?? 0) + 1);
    return counts;
  }, [state.leads]);
  const searched = funnels.filter(funnel =>
    (!filters.project || funnel.programId === filters.project) && normalize(funnel.title).includes(normalize(query)));
  const visible = searched.filter(funnel => !filters.status || funnelStatus(funnel) === filters.status);
  const filterCount = Number(!!filters.project) + Number(!!filters.status);
  const filtered = filterCount > 0 || !!normalize(query);

  function duplicate(id: string) {
    try {
      transact(state => duplicateFunnel(state, id));
      setNotice({ text: 'Копия воронки создана.' });
    } catch (cause) {
      setNotice({ text: (cause as Error).message, error: true });
    }
  }

  function updateStatus(id: string, status: FunnelStatus, transfer?: FunnelTransferPlan) {
    transact(next => {
      const funnel = next.funnels.find(item => item.id === id);
      if (!funnel) throw new Error('Воронка не найдена.');
      if (transfer) transferFunnelLeads(next, id, transfer);
      changeFunnelStatus(funnel, status);
    });
    setPendingStatus(null);
    setNotice({ text: transfer ? `Воронка архивирована. Перенесено лидов: ${transfer.leadIds.length}.` : 'Статус воронки обновлён.' });
  }

  const columns: ColumnDef<FunnelConfig>[] = [
    {
      accessorKey: 'title', header: 'Название', size: 174, sortDescFirst: false,
      sortingFn: (a, b) => collator.compare(a.original.title, b.original.title),
      cell: ({ row }) => <Link className="lab-candidate-link" href={funnelEditorHref(row.original.id)}>{row.original.title}</Link>,
    },
    {
      id: 'project', header: 'Процесс', size: 100,
      cell: ({ row }) => projectOptions.find(project => project.value === row.original.programId)?.label ?? row.original.programId,
    },
    {
      id: 'status', header: 'Статус', size: 112,
      cell: ({ row }) => <FunnelStatusCell funnel={row.original} onChange={status => setPendingStatus({ id: row.original.id, status })} />,
    },
    { id: 'stages', header: 'Этапы', size: 64, cell: ({ row }) => row.original.stages.length },
    { id: 'leads', header: 'Лиды', size: 64, cell: ({ row }) => leadCounts.get(row.original.id) ?? 0 },
    ...([
      { key: 'createdAt', header: 'Дата создания', size: 140 },
      { key: 'updatedAt', header: 'Последнее изменение', size: 205 },
    ] as const).map(({ key, header, size }): ColumnDef<FunnelConfig> => ({
      id: key, header, size, sortDescFirst: true, sortUndefined: 'last',
      accessorFn: funnel => {
        const time = Date.parse(funnel[key] ?? '');
        return Number.isNaN(time) ? undefined : time;
      },
      cell: ({ getValue }) => {
        const time = getValue<number | undefined>();
        return time === undefined ? '—' : dateFormat.format(time);
      },
    })),
    {
      id: 'actions', header: 'Действия', size: 92, sticky: 'right',
      cell: ({ row }) => <div data-row-action-trigger={row.original.id}>
        <ButtonDrop iconOnly size={Size.Xs} color={Color.Secondary} type={Type.Ghost}
          contentClassName="data-[state=closed]:animate-none" items={[
          { value: 'open', label: 'Открыть конструктор', onClick: () => router.push(funnelEditorHref(row.original.id)) },
          { value: 'automations', label: 'Автоматизации', onClick: () => setAutomationsFunnelId(row.original.id) },
          { value: 'edit', label: 'Редактировать', onClick: () => setDialog({ funnel: row.original }) },
          ...(row.original.archived ? [{
            value: 'transfer', label: 'Перенести лидов',
            disabled: !Object.values(state.leads).some(lead => lead.funnelId === row.original.id && lead.active),
            onClick: () => setTransferSource(row.original),
          }] : []),
          { value: 'duplicate', label: 'Дублировать', onClick: () => duplicate(row.original.id) },
        ]} />
      </div>,
    },
  ];

  return <div className="lab-workspace">
    <Text as="h1" className="sr-only">Воронки</Text>
    <Table className="lab-leads-table" data={visible} columns={columns} getRowId={funnel => funnel.id}
      striped stickyHeader sorting={sorting} onSortingChange={setSorting} enableColumnFilters={false} enableGlobalFilter={false}
      toolbarSlot={<div className="lab-workspace-toolbar">
        <div className="lab-leads-toolbar" role="region" aria-label="Панель воронок">
          <div className="lab-leads-toolbar-main lab-funnels-toolbar-main">
            <div className="lab-leads-toolbar-search">
              <div className="lab-search">
                <SearchAutocomplete className="lab-search-input" aria-label="Поиск воронок" placeholder="Поиск по названию"
                  value={query} onValueChange={setQuery} />
              </div>
              <Popover.Root open={!!filterDraft} onOpenChange={open => setFilterDraft(open ? { ...filters } : null)}>
                <Popover.Trigger asChild>
                  <Button ref={filterTrigger} size={Size.Sm} type={Type.Flat} color={Color.Inverse} scaling={false}
                    aria-label="Фильтр" aria-description={filterCount ? `Включено условий: ${filterCount}` : 'Условия не заданы'}>
                    Фильтр{filterCount > 0 && <Counter empty count={0} size={Size.Sm} variant={CounterVariant.Accent}
                      className="lab-filter-badge" aria-hidden="true" />}
                  </Button>
                </Popover.Trigger>
                {filterDraft && <Popover.Portal container={filterTrigger.current?.closest('.alabuga-lab')}>
                  <Popover.Content align="start" sideOffset={6} aria-label="Фильтры воронок" className="lab-filter-panel">
                    <div className="lab-filter-fields">
                      <FilterSelect size={Size.Xs} label="Статус" value={filterDraft.status}
                        options={[{ value: '', label: 'Все статусы' }, ...statusOptions]}
                        onChange={status => setFilterDraft({ ...filterDraft, status })} />
                      <FilterSelect size={Size.Xs} label="Процесс" value={filterDraft.project}
                        options={[{ value: '', label: 'Все проекты' }, ...projectOptions]}
                        onChange={project => setFilterDraft({ ...filterDraft, project })} />
                    </div>
                    <div className="lab-filter-actions">
                      <Button size={Size.Sm} type={Type.Flat} color={Color.Inverse} onClick={() => setFilterDraft(defaultFilters)}>Сбросить</Button>
                      <Button size={Size.Sm} onClick={() => { setFilters(filterDraft); setFilterDraft(null); }}>Применить</Button>
                    </div>
                  </Popover.Content>
                </Popover.Portal>}
              </Popover.Root>
            </div>
            <div className="lab-leads-toolbar-actions">
              <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={() => setDialog({})}>Создать воронку</Button>
            </div>
          </div>
          <div className="lab-leads-toolbar-presets">
            <div className="lab-preset-chips" role="group" aria-label="Статусы воронок">
              {[{ value: '', label: 'Все' }, ...statusOptions].map(option => (
                <Chips key={option.value} type={Type.Fill} size={Size.Sm} aria-label={option.label}
                  selected={filters.status === option.value} onClick={() => setFilters({ ...filters, status: option.value })}>
                  {option.label}<Counter className="lab-preset-counter"
                    count={searched.filter(funnel => !option.value || funnelStatus(funnel) === option.value).length}
                    size={Size.Sm} variant={CounterVariant.Neutral} />
                </Chips>
              ))}
            </div>
          </div>
        </div>
        {notice && <div className="lab-action-notice">
          <Alert className="lab-inline-alert" title={notice.text} type={notice.error ? Color.Danger : Color.Positive}
            role={notice.error ? 'alert' : 'status'} closable onClose={() => setNotice(null)} />
        </div>}
      </div>}
      emptyState={<div className="lab-empty-actions">
        <Text>{filtered ? 'Воронки не найдены. Измените поиск или условия фильтра.' : 'Здесь пока нет воронок'}</Text>
        {filtered
          ? <Button type={Type.Flat} onClick={() => { setQuery(''); setFilters(defaultFilters); }}>Показать все воронки</Button>
          : <Button iconLeft={Plus} onClick={() => setDialog({})}>Создать первую воронку</Button>}
      </div>} />
    {dialog && <FunnelDetailsDialog funnel={dialog.funnel} initialProject={filters.project || program} onClose={() => setDialog(null)}
      onSaved={(text, id) => {
        const created = !dialog.funnel;
        setDialog(null); setNotice({ text });
        if (created) router.push(funnelEditorHref(id));
      }} />}
    {automationsFunnelId && <FunnelAutomationsDialog funnelId={automationsFunnelId} onClose={() => setAutomationsFunnelId(null)} />}
    {pendingStatus && <FunnelStatusConfirmation {...pendingStatus} onCancel={() => setPendingStatus(null)}
      onConfirm={transfer => updateStatus(pendingStatus.id, pendingStatus.status, transfer)} />}
    {transferSource && <FunnelTransferDialog source={transferSource} onClose={() => setTransferSource(null)}
      onTransferred={count => { setTransferSource(null); setNotice({ text: `Перенесено лидов: ${count}. Исходные участия сохранены в архиве.` }); }} />}
  </div>;
}
