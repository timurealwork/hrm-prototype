'use client';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Color, Counter, CounterVariant, DateRange, SearchAutocomplete, Size, Table, TabsOverflow, Text, Tooltip, Type, type ColumnDef, type DateRangeDateInput } from '@games-alabuga/ui-kit-dev-redesign';
import { format, parseISO } from 'date-fns';
import { Popover, Tooltip as RadixTooltip } from 'radix-ui';
import { Columns3, Plus, Settings, Table2 } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { useHrmProgram } from '@/components/hrm/hr-program';
import { ensureProgramWorkspace } from '@/lib/hrm/seed';
import { projectLeads } from '@/lib/hrm/selectors';
import { leadActivityTime } from '@/lib/hrm/activity';
import { columns as baseColumns, labels, owners, type Column, type Lead } from '@/app/proto/lidy/crud-lidov/data';
import { isEmploymentFunnel } from '@/lib/hrm/funnel-kind';
import { filterFields, conditionError, findFilterField } from '@/app/proto/lidy/crud-lidov/filter-model';
import { ActionDialog } from './action-dialog';
import { CreateLead } from './create-lead';
import { FiltersPanel } from './filter-editor';
import { allLeadsTab, applyLeadAction, archiveStatus, getPresetTabs, initializeStagePresets, initialWorkspace, nameColumnLabels, presetIncludesArchive, resolveLeadColumnIds, visibleLeads, type LeadAction, type Workspace } from './lead-model';
import { readWorkspaces, WORKSPACE_KEY } from './workspace-storage';
import { LAB_LEADS } from './navigation';
import { LeadOwnerCell } from './lead-cell-editors';
import { BulkLeadActions } from './bulk-lead-actions';
import { FilterSelect } from './filter-select';
import { ResponsibleProfile } from './responsible-picker';
import { StageLabel } from './stage-label';
import { leadDisplayName } from './lead-display-name';
import { ContactChip } from './contact-chip';
import { CandidateDialog } from './candidate-dialog';
import { LeadKanban } from './lead-kanban';

type QuickFilters = Pick<Workspace, 'owner' | 'stage' | 'activity'>;
const defaultFilters: QuickFilters = { owner: '', stage: '', activity: { mode: 'all' } };

function dateKey(value?: DateRangeDateInput) {
  return value ? format(value instanceof Date ? value : value.toDate(), 'yyyy-MM-dd') : '';
}

export function LeadsLab({ initialFunnel, initialLead }: { initialFunnel?: string; initialLead?: number }) {
  const { state, transact, getState } = useHrm();
  const router = useRouter();
  const [program] = useHrmProgram();
  const requested = state.funnels.find(f => f.id === initialFunnel);
  const [chosen, setChosen] = useState(initialFunnel ?? '');
  const programId = program;
  useEffect(() => { if (!state.funnels.some(f => f.programId === programId)) transact(s => ensureProgramWorkspace(s, programId)); }, [programId, state.funnels, transact]);
  const funnels = state.funnels.filter(f => f.programId === programId && !f.archived);
  const funnel = funnels.find(f => f.id === chosen && !isEmploymentFunnel(f) && !f.draft) ?? funnels.find(f => !isEmploymentFunnel(f) && !f.draft);
  const [settings, setSettings] = useState<Record<string, Workspace>>({});
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { try { setSettings(readWorkspaces(localStorage.getItem(WORKSPACE_KEY))); } catch { setStorageError(true); } setReady(true); }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(settings)); } catch { setStorageError(true); } } }, [settings, ready]);
  const funnelId = funnel?.id;
  const funnelStages = funnel?.stages;
  const storedConfig = funnelId ? settings[funnelId] : undefined;
  const config = useMemo(() => funnelStages ? initializeStagePresets(storedConfig ?? initialWorkspace(), funnelStages) : initialWorkspace(), [storedConfig, funnelStages]);
  useEffect(() => {
    if (!ready || !funnelId || !funnelStages) return;
    setSettings(previous => {
      const saved = previous[funnelId];
      const initialized = initializeStagePresets(saved ?? initialWorkspace(), funnelStages);
      return saved === initialized ? previous : { ...previous, [funnelId]: initialized };
    });
  }, [ready, funnelId, funnelStages]);
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const update = (patch: Partial<Workspace>) => {
    if (funnel) setSettings(previous => ({ ...previous, [funnel.id]: { ...initializeStagePresets(previous[funnel.id] ?? initialWorkspace(), funnel.stages), ...patch } }));
    if (['query', 'owner', 'active', 'stage', 'activity', 'presets'].some(key => key in patch)) setSelection({});
  };
  const [filterDraft, setFilterDraft] = useState<QuickFilters | null>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const openFilters = () => setFilterDraft({ owner: config.owner, stage: config.stage, activity: config.activity });
  const [createOpen, setCreateOpen] = useState(false);
  const [mode, setMode] = useState<'table' | 'kanban'>('table');
  const modeTrigger = useRef<HTMLButtonElement>(null);
  const restoreModeFocus = useRef(false);
  const nextMode = mode === 'table' ? 'kanban' : 'table';
  const modeHint = nextMode === 'kanban' ? 'Переключиться на канбан' : 'Переключиться на таблицу';
  useEffect(() => {
    if (!restoreModeFocus.current) return;
    restoreModeFocus.current = false;
    modeTrigger.current?.focus();
  }, [mode]);
  const [viewed, setViewed] = useState<number | null>(initialLead ?? null);
  const [dialog, setDialog] = useState<{ kind: Exclude<LeadAction, 'archive'>; ids: number[]; initialValue?: string } | null>(null);
  const [settingsPanel, setSettingsPanel] = useState<{ presetId?: string } | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean; createdId?: number; undo?: UndoAction } | null>(null);
  useEffect(() => {
    const chosenProgram = state.funnels.find(f => f.id === chosen)?.programId;
    if (chosen && chosenProgram && chosenProgram !== program) {
      setChosen('');
      setViewed(null);
      setFilterDraft(null);
      router.replace(LAB_LEADS);
    }
  }, [program, chosen, state.funnels, router]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 10000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const fields = useMemo(() => filterFields(state, funnel?.id ?? ''), [state, funnel?.id]);
  const leads = useMemo(() => projectLeads(state).filter(l => state.leads[l.id].funnelId === funnel?.id)
    .map(lead => ({ ...lead, name: leadDisplayName(lead) })), [state, funnel?.id]);
  const visible = visibleLeads(state, leads, config, fields);
  const visibleIds = new Set(visible.map(l => String(l.id)));
  const activePreset = config.presets.find(p => p.id === config.active);
  const invalidPreset = activePreset?.conditions.some(c => conditionError(c, findFilterField(fields, c.field)));
  const invalidActivity = (activity: Workspace['activity']) => activity.mode === 'range' && conditionError(
    { field: 'lastActivity', op: 'between', from: activity.from, to: activity.to }, fields.find(f => f.key === 'lastActivity'),
  );
  const activityError = invalidActivity(config.activity);
  const draftActivityError = filterDraft && invalidActivity(filterDraft.activity);
  const filtered = !!(config.query || activePreset || config.owner || config.stage || config.activity.mode !== 'all');
  const reset = () => update({ ...defaultFilters, query: '', active: null });
  const quickFilterCount = Number(!!config.owner) + Number(!!config.stage) + Number(config.activity.mode !== 'all');
  const stageDefinitions = funnel?.stages.slice().sort((a, b) => a.order - b.order) ?? [];
  const stages = stageDefinitions.map(stage => stage.title);
  const archiveStage = stageDefinitions.find(stage => stage.archiveStage);
  const statusOptions = [
    ...stageDefinitions.filter(stage => !stage.archiveStage).map(stage => ({ value: stage.title, label: stage.title })),
    { value: archiveStatus, label: archiveStage ? `Архивный · ${archiveStage.title}` : 'Архивный' },
  ];
  function finishAction(result: ReturnType<typeof applyLeadAction>, undo?: UndoAction) {
    setNotice({ text: `Обновлено: ${result.done.length}.` + (result.failures.length ? ` Пропущено: ${result.failures.length}. ${result.failures.join(' ')}` : ''), error: !!result.failures.length, undo });
    setSelection(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !result.done.includes(Number(id)))));
    setDialog(null);
  }
  const openAction = (kind: Exclude<LeadAction, 'archive'>, ids: number[]) => { if (ids.length) setDialog({ kind, ids }); };
  const allColumns = useMemo<ColumnDef<Lead>[]>(() => [...new Set([...Object.keys(nameColumnLabels), 'owner', 'phone', 'lastActivity', ...baseColumns.filter(key => key !== 'name' && key !== 'stage'), 'telegram'])].map(key => ({
    id: key, header: nameColumnLabels[key as keyof typeof nameColumnLabels] ?? labels[key as Column], size: key === 'name' ? 280 : key === 'owner' ? 240 : 175,
    accessorFn: lead => key in nameColumnLabels ? lead.name : key === 'lastActivity' ? leadActivityTime(getState(), lead.id) ?? 0 : lead[key as keyof Lead],
    cell: ({ row }) => {
      const lead = row.original;
      if (key in nameColumnLabels) return <a className="lab-candidate-link" title={lead.name || undefined} href={`${LAB_LEADS}?funnel=${encodeURIComponent(getState().leads[lead.id]?.funnelId ?? '')}&lead=${lead.id}`} onClick={event => {
        event.stopPropagation();
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); setViewed(lead.id);
      }}>{lead.name}</a>;
      if (key === 'owner') return <LeadOwnerCell asSelect size={Size.Xs} lead={lead} onSaved={(text, undo) => setNotice({ text, undo })} />;
      if (key === 'phone' || key === 'telegram') {
        const contact = String(lead[key] ?? '').trim();
        if (!contact) return null;
        return <ContactChip value={contact} label={key === 'phone' ? 'телефон' : 'Telegram'} />;
      }
      if (key === 'lastActivity') { const time = row.getValue<number>('lastActivity'); return time === 0 ? null : new Date(time).toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' }); }
      const value = lead[key as keyof Lead];
      return Array.isArray(value) ? value.join(', ') : String(value ?? '');
    },
  })), [getState]);
  useEffect(() => { setSelection({}); setNotice(null); }, [funnel?.id]);
  const rowActions = (lead: Lead) => [
    ...(lead.technical || state.leads[lead.id]?.closureReason === 'transferred' ? [] : lead.archived
      ? [
        { value: 'restore', label: 'Восстановить', onClick: () => openAction('restore', [lead.id]) },
      ]
      : [{ value: 'owner', label: 'Назначить ответственного', onClick: () => openAction('owner', [lead.id]) }, { value: 'stage', label: 'Изменить статус', onClick: () => openAction('stage', [lead.id]) }]),
  ];
  const quickFilters = <Popover.Root open={!!filterDraft} onOpenChange={open => open ? openFilters() : setFilterDraft(null)}>
    <Popover.Trigger asChild>
      <Button ref={filterTrigger} size={Size.Sm} type={Type.Flat} color={Color.Inverse} scaling={false}
        aria-label="Фильтр" aria-description={quickFilterCount ? `Включено условий: ${quickFilterCount}` : 'Условия не заданы'}>
        Фильтр{quickFilterCount > 0 && <Counter empty count={0} size={Size.Sm} variant={CounterVariant.Accent}
          className="lab-filter-badge" aria-hidden="true" />}</Button>
    </Popover.Trigger>
    {filterDraft && <Popover.Portal container={filterTrigger.current?.closest('.alabuga-lab')}>
      <Popover.Content align="start" sideOffset={6} aria-label="Фильтры лидов" className="lab-filter-panel">
        <div className="lab-filter-fields">
        <FilterSelect size={Size.Xs} label="Ответственный" value={filterDraft.owner || '__all'} options={[
          { value: '__all', label: 'Все ответственные', content: 'Все ответственные' },
          { value: '__unassigned', label: 'Не назначен', content: <ResponsibleProfile name="" /> },
          ...Array.from(new Set([...owners, ...leads.map(l => l.owner)])).filter(Boolean)
            .map(name => ({ value: name, label: name, content: <ResponsibleProfile name={name} /> })),
        ]} onChange={owner => setFilterDraft({ ...filterDraft, owner: owner === '__all' ? '' : owner })} />
        <FilterSelect size={Size.Xs} label="Этап" textValue value={filterDraft.stage || '__work'} options={[
          { value: '__work', label: presetIncludesArchive(activePreset, fields) ? 'Все лиды' : 'В работе' },
          ...stages.map(stage => ({ value: stage, label: stage })),
          { value: 'archive', label: 'Архив' },
        ].map(option => ({
          ...option,
          content: <span><StageLabel stage={option.label} /></span>,
        }))} onChange={stage => setFilterDraft({ ...filterDraft, stage: stage === '__work' ? '' : stage })} />
        <FilterSelect size={Size.Xs} label="Период активности" value={filterDraft.activity.mode === 'recent' ? String(filterDraft.activity.days) : filterDraft.activity.mode} options={[{ value: 'all', label: 'За всё время' }, ...[7, 14, 30].map(n => ({ value: String(n), label: `За ${n} дней` })), { value: 'range', label: 'Диапазон дат' }].map(option => ({ ...option, content: option.label }))} onChange={value => setFilterDraft({ ...filterDraft, activity: value === 'all' ? { mode: 'all' } : value === 'range' ? { mode: 'range', from: '', to: '' } : { mode: 'recent', days: Number(value) as 7 | 14 | 30 } })} />
        {filterDraft.activity.mode === 'range' && <DateRange size={Size.Xs} placeholderStart="Дата с" placeholderEnd="Дата по"
          hint={draftActivityError ? 'Укажите корректные границы периода активности.' : 'Календарные даты по Москве'}
          error={!!draftActivityError}
          value={{ start: parseISO(filterDraft.activity.from), end: parseISO(filterDraft.activity.to) }}
          onChange={({ start, end }) => setFilterDraft({ ...filterDraft, activity: {
            mode: 'range', from: dateKey(start), to: dateKey(end),
          } })} />}
        </div>
        <div className="lab-filter-actions">
          <Button size={Size.Sm} type={Type.Flat} color={Color.Inverse} onClick={() => setFilterDraft(defaultFilters)}>Сбросить</Button>
          <Button size={Size.Sm} disabled={!!draftActivityError} onClick={() => { update(filterDraft); setFilterDraft(null); }}>Применить</Button>
        </div>
      </Popover.Content>
    </Popover.Portal>}
  </Popover.Root>;
  // Оболочка — AppShellKit снаружи (screen.tsx): тот же Header/Sidebar, что у шаблона КК.
  if (!funnel || !ready) return <Text>Загружаем воронки…</Text>;
  const columnOptions = allColumns.map(column => ({ id: String(column.id), label: String(column.header) }));
  const availableColumns = columnOptions.map(column => column.id);
  const baseColumnIds = resolveLeadColumnIds(availableColumns, config.columns);
  const tableColumnIds = resolveLeadColumnIds(availableColumns, baseColumnIds, activePreset?.columns);
  const presetTabs = getPresetTabs(config.presets, config.allTabIndex)
    .filter(({ id }) => !config.hiddenPresetIds?.includes(id))
    .map(({ id, label, preset }) => {
      const invalid = activityError || preset?.conditions.some(condition => conditionError(condition, findFilterField(fields, condition.field)));
      if (invalid) return { value: id, label, counter: '—' };
      const count = visibleLeads(state, leads, { ...config, active: preset?.id ?? null }, fields).length;
      return { value: id, label, counterProps: { count, size: Size.Sm, variant: CounterVariant.Neutral, className: 'lab-preset-counter' } };
    });
  const toolbar = <div className="lab-workspace-toolbar">
      <div className="lab-leads-toolbar" role="region" aria-label="Панель лидов">
        <div className="lab-leads-toolbar-main">
          <div className="lab-leads-toolbar-search">
            <div className="lab-search"><SearchAutocomplete className="lab-search-input" aria-label="Поиск лидов" placeholder="Телефон, Telegram, ФИО или ID" value={config.query} onValueChange={query => update({ query })} /></div>
            {quickFilters}
          </div>
          <div className="lab-leads-toolbar-actions">
            <RadixTooltip.Provider delayDuration={250}>
              <RadixTooltip.Root>
                <RadixTooltip.Trigger asChild>
                  <Button ref={modeTrigger} className="lab-leads-view-toggle" iconOnly={nextMode === 'kanban' ? Columns3 : Table2}
                    size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label={modeHint} onClick={event => {
                      restoreModeFocus.current = event.detail === 0;
                      setMode(nextMode);
                    }} />
                </RadixTooltip.Trigger>
                <RadixTooltip.Portal>
                  <RadixTooltip.Content className="lab-leads-view-hint" side="bottom" sideOffset={8} collisionPadding={8}>
                    <Tooltip.Surface><Text variant="b2" color="basic" shade="complementary">{modeHint}</Text></Tooltip.Surface>
                  </RadixTooltip.Content>
                </RadixTooltip.Portal>
              </RadixTooltip.Root>
            </RadixTooltip.Provider>
            <Button iconOnly={Settings} size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label="Настройка таблицы" title="Настройка таблицы"
              onClick={() => setSettingsPanel({})} />
            <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={() => setCreateOpen(true)}>Создать лида</Button>
          </div>
        </div>
        <div className="lab-leads-toolbar-presets">
          {presetTabs.length > 0 && <TabsOverflow className="lab-preset-tabs" aria-label="Сохранённые фильтры" size={Size.Sm} moreLabel="Ещё" items={presetTabs}
            value={activePreset?.id ?? allLeadsTab} onValueChange={id => update({ active: id === allLeadsTab ? null : id })} />}
        </div>
      </div>
      <div className="lab-feedback">
        {notice && <div className="lab-action-notice"><Alert className="lab-inline-alert" title={notice.text} type={notice.error ? Color.Warning : Color.Positive} closable onClose={() => setNotice(null)} actions={notice.undo ? <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={() => {
          try { notice.undo?.(); setNotice({ text: 'Действие отменено.' }); }
          catch (cause) { setNotice({ text: (cause as Error).message, error: true }); }
        }}>Отменить</Button> : undefined} role="status" /></div>}
        {notice?.createdId && !visibleIds.has(String(notice.createdId)) && <div className="lab-actions"><Text>Созданный лид скрыт текущими условиями списка.</Text><Button type={Type.Flat} onClick={() => { update({ query: `#${notice.createdId}`, owner: '', active: null, stage: '', activity: { mode: 'all' } }); setNotice(null); }}>Показать созданного лида</Button></div>}
        {storageError && <Alert className="lab-inline-alert" title="Настройки доступны до закрытия страницы: браузер не разрешает их сохранить." type={Color.Warning} />}
        {initialFunnel && !requested && <Alert className="lab-inline-alert" title="Воронка из ссылки не найдена. Открыта доступная воронка." type={Color.Warning} />}
        {invalidPreset && <Alert className="lab-inline-alert" title="В фильтре есть недоступное поле или невалидное условие. Отредактируйте фильтр." type={Color.Warning} />}
        {invalidPreset && activePreset && <Button type={Type.Flat} onClick={() => setSettingsPanel({ presetId: activePreset.id })}>Исправить фильтр</Button>}
        {activityError && !filterDraft && <div className="lab-actions"><Text role="status">Период активности задан некорректно.</Text><Button type={Type.Flat} onClick={openFilters}>Исправить период</Button></div>}
      </div>
      </div>;
  return (
    <div className={`lab-workspace${mode === 'kanban' ? ' lab-workspace-kanban' : ''}`}>
      {mode === 'table' ? <Table toolbarSlot={toolbar} className="lab-leads-table" data={activityError || invalidPreset ? [] : visible} columns={tableColumnIds.flatMap(id => allColumns.filter(column => column.id === id))} getRowId={lead => String(lead.id)} striped
        enableRowSelection={row => !row.original.technical && state.leads[row.original.id]?.closureReason !== 'transferred'} rowSelection={selection} onRowSelectionChange={setSelection}
        popoverAction={{
          className: 'lab-bulk-popover',
          selectedLabel: count => <Text variant="b2">Выбрано: {count}</Text>,
          closeAriaLabel: 'Снять выбор',
          onClose: () => setSelection({}),
          children: ({ selectedRows }) => {
            const active = selectedRows.filter(row => !row.original.archived).map(row => row.original.id);
            const archived = selectedRows.filter(row => row.original.archived).map(row => row.original.id);
            return <BulkLeadActions key={[...active, ...archived].sort().join(',')}
              hasActive={active.length > 0} hasArchived={archived.length > 0} statusOptions={statusOptions}
              owners={[...owners, ...Object.values(state.leads).map(lead => lead.owner)]}
              onApply={(kind, value) => {
                const ids = kind === 'restore' ? archived : active;
                if (kind === 'restore' || (kind === 'stage' && (value === 'Оффер' || value === archiveStatus))) {
                  setDialog({ kind, ids, initialValue: value });
                  return;
                }
                try {
                  let result: ReturnType<typeof applyLeadAction> | undefined;
                  const undo = undoableTransaction(getState, transact, next => { result = applyLeadAction(next, { kind, ids, value, comment: '' }); });
                  if (result) finishAction(result, result.done.length ? undo : undefined);
                } catch (cause) { setNotice({ text: (cause as Error).message, error: true }); }
              }} />;
          },
        }}
        sorting={config.sorting} onSortingChange={next => update({ sorting: typeof next === 'function' ? next(config.sorting) : next })}
        enableColumnFilters={false} enableGlobalFilter={false} stickyHeader onRowClick={row => setViewed(row.original.id)} rowActions={row => rowActions(row.original)}
        emptyState={<div className="lab-empty-actions"><Text>{activityError || invalidPreset ? 'Проверьте условия фильтра' : filtered ? 'Лиды не найдены. Измените поиск или условия фильтра.' : 'Здесь пока нет лидов'}</Text>{filtered ? <Button type={Type.Flat} onClick={reset}>Показать всех лидов</Button> : <Button iconLeft={Plus} onClick={() => setCreateOpen(true)}>Создать первого лида</Button>}</div>} />
      : <>{toolbar}<LeadKanban leads={visible} stages={funnel.stages} onOpen={setViewed} onCreate={() => setCreateOpen(true)} startStageId={funnel.startStageId} rowActions={rowActions} onOwnerSaved={(text, undo) => setNotice({ text, undo })} /></>}
      {createOpen && <CreateLead funnelId={funnel.id} onClose={() => setCreateOpen(false)} onCreated={(id, undo) => { setCreateOpen(false); setNotice({ text: `Лид №${id} создан.`, createdId: id, undo }); }} onOpen={setViewed} />}
      {dialog && <ActionDialog key={dialog.kind + dialog.ids.join(',')} {...dialog} statusOptions={statusOptions} onClose={() => setDialog(null)} onDone={finishAction} />}
      {settingsPanel && <FiltersPanel key={funnel.id} initialEditId={settingsPanel.presetId} presets={config.presets} hiddenPresetIds={config.hiddenPresetIds} allTabIndex={config.allTabIndex} active={config.active}
        fields={fields} baseColumns={baseColumnIds} columnOptions={columnOptions} onUpdate={update} onClose={() => setSettingsPanel(null)} />}
      {viewed !== null && <CandidateDialog key={viewed} leadId={viewed} onClose={() => setViewed(null)} />}
    </div>
  );
}
