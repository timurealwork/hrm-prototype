'use client';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, ButtonDrop, Chips, Color, Counter, CounterVariant, DateRange, IconButton, ListItem, ListItemVariant, Popover as KitPopover, SearchAutocomplete, Separator, Size, Table, TabsOverflow, Text, Tooltip, Type, type ColumnDef, type DateRangeDateInput } from '@games-alabuga/ui-kit-dev-redesign';
import { format, parseISO } from 'date-fns';
import { Popover, Tooltip as RadixTooltip } from 'radix-ui';
import { Columns3, EllipsisVertical, Pencil, Plus, Settings, SlidersHorizontal, Table2, X } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { useHrmProgram } from '@/components/hrm/hr-program';
import { closeNotification, showNotification } from '@/components/hrm/show-notification';
import { OFFICE_HIRING_ID } from '@/lib/automation/office-hiring';
import { ensureProgramWorkspace } from '@/lib/hrm/seed';
import { HRM_PROGRAMS } from '@/lib/hrm/programs';
import { projectLeads } from '@/lib/hrm/selectors';
import { leadActivityTime } from '@/lib/hrm/activity';
import { columns as baseColumns, labels, owners, type Column, type Lead } from '@/app/proto/lidy/crud-lidov/data';
import { isEmploymentFunnel } from '@/lib/hrm/funnel-kind';
import { filterFields, conditionError, findFilterField } from '@/app/proto/lidy/crud-lidov/filter-model';
import { ActionDialog } from './action-dialog';
import { CreateLead } from './create-lead';
import { FiltersPanel } from './filter-editor';
import { allLeadsTab, applyLeadAction, archiveActionLabel, archiveStatus, getPresetTabs, initializeStagePresets, initialWorkspace, leadStatusOptions, nameColumnLabels, presetIncludesArchive, resolveLeadColumnIds, visibleLeads, type LeadAction, type Workspace } from './lead-model';
import { readWorkspaces, WORKSPACE_KEY } from './workspace-storage';
import { LAB_LEADS } from './navigation';
import { LeadOwnerCell, LeadStageCell } from './lead-cell-editors';
import { BulkLeadActions } from './bulk-lead-actions';
import { FilterSelect } from './filter-select';
import { ResponsibleProfile } from './responsible-picker';
import { StageLabel } from './stage-label';
import { leadDisplayName } from './lead-display-name';
import { ContactChip } from './contact-chip';
import { CandidateDialog } from './candidate-dialog';
import { LeadChat } from './lead-chat';
import { LeadKanban } from './lead-kanban';
import { readVacancyLinks, type VacancyLink } from '@/lib/requests/vacancy-links';

type QuickFilters = Pick<Workspace, 'owner' | 'stage' | 'activity'>;
const defaultFilters: QuickFilters = { owner: '', stage: '', activity: { mode: 'all' } };

function dateKey(value?: DateRangeDateInput) {
  return value ? format(value instanceof Date ? value : value.toDate(), 'yyyy-MM-dd') : '';
}

function PresetTabActions({ label, onAction }: { label: string; onAction: (action: 'edit' | 'delete', trigger: HTMLButtonElement | null) => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handedOff = useRef(false);

  function selectAction(action: 'edit' | 'delete') {
    handedOff.current = true;
    setOpen(false);
    onAction(action, trigger.current);
  }

  return <KitPopover open={open} onOpenChange={next => {
    if (next) handedOff.current = false;
    setOpen(next);
  }}>
    <KitPopover.Trigger>
      <IconButton ref={trigger} className="lab-preset-tab-trigger" icon={EllipsisVertical} size={Size.Sm} type="ghost" scaling={false}
        color={Color.Secondary} aria-label={`Действия с пресетом «${label}»`} />
    </KitPopover.Trigger>
    <KitPopover.Content className="lab-preset-menu" align="start" sideOffset={6} aria-label={`Действия с пресетом «${label}»`}
      onCloseAutoFocus={event => { if (handedOff.current) event.preventDefault(); }}>
      <KitPopover.Surface className="lab-preset-menu-actions">
        <ListItem size={Size.Sm} iconLeft={Pencil} onClick={() => selectAction('edit')}>Редактировать</ListItem>
        <Separator className="lab-preset-menu-divider" aria-hidden="true" />
        <ListItem size={Size.Sm} prefix={<span className="lab-preset-menu-trash" aria-hidden="true" />} variant={ListItemVariant.Danger}
          onClick={() => selectAction('delete')}>Удалить</ListItem>
      </KitPopover.Surface>
    </KitPopover.Content>
  </KitPopover>;
}

export function LeadsLab({ initialFunnel, initialLead, initialVacancyId }: { initialFunnel?: string; initialLead?: number; initialVacancyId?: string }) {
  const { state, transact, getState } = useHrm();
  const router = useRouter();
  const [program, setProgram] = useHrmProgram();
  const requested = state.funnels.find(f => f.id === initialFunnel);
  const [chosen, setChosen] = useState(initialFunnel ?? '');
  const [vacancyLinks, setVacancyLinks] = useState<VacancyLink[]>([]);
  const [vacancyId, setVacancyId] = useState(initialVacancyId ?? '');
  const openedVacancyLeads = useRef(false);
  useEffect(() => { setVacancyLinks(readVacancyLinks()); }, []);
  const programId = program;
  const demoProgram = HRM_PROGRAMS.some(item => item.id === programId && item.demo);
  useEffect(() => { if (!demoProgram && !state.funnels.some(f => f.programId === programId)) transact(s => ensureProgramWorkspace(s, programId)); }, [demoProgram, programId, state.funnels, transact]);
  const funnels = state.funnels.filter(f => f.programId === programId && !f.archived && !isEmploymentFunnel(f));
  const funnel = funnels.find(f => f.id === chosen) ?? funnels.find(f => !f.draft) ?? funnels.find(f => Object.values(state.leads).some(lead => lead.funnelId === f.id));
  const canCreate = !!funnel && !funnel.draft && (!demoProgram || funnel.id === OFFICE_HIRING_ID);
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
  const [filterDraft, setFilterDraft] = useState<(QuickFilters & { vacancy: string }) | null>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const openFilters = () => setFilterDraft({ vacancy: vacancyId, owner: config.owner, stage: config.stage, activity: config.activity });
  const [chats, setChats] = useState<{ id: number; name: string; activation: number }[]>([]);
  function openChat({ id, name }: Lead) {
    setChats(current => current.some(chat => chat.id === id)
      ? current.map(chat => chat.id === id ? { id, name, activation: chat.activation + 1 } : chat)
      : [...current, { id, name, activation: 0 }]);
  }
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
  const [dialog, setDialog] = useState<{ kind: LeadAction; ids: number[]; initialStage?: string } | null>(null);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [settingsPanel, setSettingsPanel] = useState<{ create?: true; presetId?: string; deleteId?: string } | null>(null);
  const settingsMenuAction = useRef(false);
  const settingsTrigger = useRef<HTMLButtonElement>(null);
  const presetActionTrigger = useRef<HTMLButtonElement | null>(null);
  const actionNotification = useRef<string | null>(null);
  const warnedAboutStorage = useRef(false);
  const missingFunnel = useRef<string | null>(null);
  const openedDirectLink = useRef(false);
  useEffect(() => {
    const chosenProgram = state.funnels.find(f => f.id === chosen)?.programId;
    if (!openedDirectLink.current && initialFunnel === chosen && chosenProgram) {
      if (chosenProgram !== program) {
        setProgram(chosenProgram);
        return;
      }
      openedDirectLink.current = true;
    }
    if (chosen && chosenProgram && chosenProgram !== program) {
      setChosen('');
      setViewed(null);
      setFilterDraft(null);
      router.replace(LAB_LEADS);
    }
  }, [program, chosen, initialFunnel, state.funnels, router, setProgram]);
  useEffect(() => {
    if (storageError && !warnedAboutStorage.current) {
      warnedAboutStorage.current = true;
      showNotification('Настройки доступны до закрытия страницы: браузер не разрешает их сохранить.', 'warning');
    }
  }, [storageError]);
  useEffect(() => {
    if (!initialVacancyId || !vacancyLinks.length) return;
    const link = vacancyLinks.find(item => item.id === initialVacancyId);
    if (!link) return;
    setVacancyId(link.id);
    const target = state.funnels.find(funnel => funnel.id === link.funnelId);
    if (!target) return;
    if (target.programId !== program) setProgram(target.programId);
    if (chosen !== target.id) setChosen(target.id);
  }, [initialVacancyId, vacancyLinks, state.funnels, program, chosen, setProgram]);
  useEffect(() => {
    if (initialFunnel || openedVacancyLeads.current || !initialVacancyId || !ready || !funnel) return;
    const link = vacancyLinks.find(item => item.id === initialVacancyId);
    if (!link?.funnelId || funnel.id !== link.funnelId) return;
    openedVacancyLeads.current = true;
    if (config.active || config.query || config.owner || config.stage || config.activity.mode !== 'all') {
      update({ active: null, query: '', owner: '', stage: '', activity: { mode: 'all' } });
    }
  }, [initialFunnel, initialVacancyId, ready, funnel, vacancyLinks, config]);
  useEffect(() => {
    if (!initialFunnel || requested) {
      missingFunnel.current = null;
    } else if (ready && funnelId && missingFunnel.current !== initialFunnel) {
      missingFunnel.current = initialFunnel;
      showNotification('Воронка из ссылки не найдена. Открыта доступная воронка.', 'warning');
    }
  }, [initialFunnel, requested, ready, funnelId]);
  const fields = useMemo(() => filterFields(state, funnel?.id ?? ''), [state, funnel?.id]);
  const leads = useMemo(() => projectLeads(state).filter(l => state.leads[l.id].funnelId === funnel?.id)
    .map(lead => ({ ...lead, name: leadDisplayName(lead) })), [state, funnel?.id]);
  const visible = visibleLeads(state, leads, config, fields);
  const activePreset = config.presets.find(p => p.id === config.active);
  const presetBar = useRef<HTMLDivElement>(null);
  const previousTabPositions = useRef<Map<HTMLElement, number> | null>(null);
  const tabMotion = useRef(new WeakMap<HTMLElement, Animation>());
  useLayoutEffect(() => {
    const positions = previousTabPositions.current;
    previousTabPositions.current = null;
    if (!positions) return;

    // Start from the visible positions even if the previous transition is still running.
    for (const element of positions.keys()) tabMotion.current.get(element)?.cancel();
    for (const [element, previousLeft] of positions) {
      if (!element.isConnected) continue;
      const offset = previousLeft - element.getBoundingClientRect().left;
      if (Math.abs(offset) < 0.5) continue;
      const motion = {
        duration: 180,
        easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
      };
      tabMotion.current.set(element, element.animate([{ translate: `${offset}px 0` }, { translate: '0 0' }], motion));
      const trigger = element.parentElement?.nextElementSibling;
      if (trigger?.classList.contains('lab-preset-tab-trigger')) {
        trigger.animate([{ transform: `translateX(${offset}px)` }, { transform: 'none' }], motion);
      }
    }
  }, [config.active]);
  const invalidPreset = activePreset?.conditions.some(c => conditionError(c, findFilterField(fields, c.field)));
  const invalidActivity = (activity: Workspace['activity']) => activity.mode === 'range' && conditionError(
    { field: 'lastActivity', op: 'between', from: activity.from, to: activity.to }, fields.find(f => f.key === 'lastActivity'),
  );
  const activityError = invalidActivity(config.activity);
  const draftActivityError = filterDraft && invalidActivity(filterDraft.activity);
  const filtered = !!(vacancyId || config.query || activePreset || config.owner || config.stage || config.activity.mode !== 'all');
  function clearVacancy() {
    setVacancyId('');
    router.replace(funnelId ? `${LAB_LEADS}?funnel=${encodeURIComponent(funnelId)}` : LAB_LEADS);
  }
  function applyFilters() {
    if (!filterDraft || !funnel) return;
    const { vacancy, ...filters } = filterDraft;
    const link = vacancyLinks.find(item => item.id === vacancy);
    const target = vacancy ? state.funnels.find(item => item.id === link?.funnelId) : funnel;
    if (!target) {
      showNotification('У этой вакансии пока нет воронки.', 'warning');
      return;
    }
    if (target.id !== funnel.id && filters.stage !== 'archive' && !target.stages.some(stage => stage.title === filters.stage)) filters.stage = '';
    setSettings(previous => ({
      ...previous,
      [target.id]: { ...initializeStagePresets(previous[target.id] ?? initialWorkspace(), target.stages), ...filters },
    }));
    setSelection({});
    setFilterDraft(null);
    if (vacancy === vacancyId) return;
    if (!vacancy) { clearVacancy(); return; }
    router.replace(`${LAB_LEADS}?funnel=${encodeURIComponent(target.id)}&vacancy=${encodeURIComponent(vacancy)}`);
  }
  const reset = () => {
    update({ ...defaultFilters, query: '', active: null });
    if (vacancyId) clearVacancy();
  };
  const quickFilterCount = Number(!!vacancyId) + Number(!!config.owner) + Number(!!config.stage) + Number(config.activity.mode !== 'all');
  const stageDefinitions = funnel?.stages.slice().sort((a, b) => a.order - b.order) ?? [];
  const stages = stageDefinitions.map(stage => stage.title);
  function finishAction(result: ReturnType<typeof applyLeadAction>, undo?: UndoAction) {
    const text = `Обновлено: ${result.done.length}.` + (result.failures.length ? ` Пропущено: ${result.failures.length}. ${result.failures.join(' ')}` : '');
    notifyLeadAction(text, undo, result.failures.length ? 'warning' : 'success');
    setSelection(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !result.done.includes(Number(id)))));
    setDialog(null);
  }
  function notifyLeadAction(message: string, undo?: UndoAction, type: 'success' | 'warning' = 'success', showCreated?: () => void) {
    if (actionNotification.current) closeNotification(actionNotification.current);
    const id = showNotification(message, type, {
      description: showCreated ? 'Созданный лид скрыт текущими условиями списка.' : undefined,
      actions: (undo || showCreated) ? <div className="lab-actions">
        {undo && <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={() => {
          closeNotification(id);
          try {
            undo();
            showNotification('Действие отменено.', 'success');
          } catch (cause) {
            showNotification((cause as Error).message, 'error');
          }
        }}>Отменить</Button>}
        {showCreated && <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={() => {
          closeNotification(id);
          showCreated();
        }}>Показать созданного лида</Button>}
      </div> : undefined,
    });
    actionNotification.current = undo || showCreated ? id : null;
  }
  function finishCreation(id: number, undo?: UndoAction) {
    setCreateOpen(false);
    const next = getState();
    const created = projectLeads(next).find(lead => lead.id === id);
    const isVisible = created && !invalidPreset && !activityError &&
      visibleLeads(next, [{ ...created, name: leadDisplayName(created) }], config, fields).length > 0;
    notifyLeadAction(`Лид №${id} создан.`, undo, 'success', isVisible ? undefined :
      () => update({ query: `#${id}`, owner: '', active: null, stage: '', activity: { mode: 'all' } }));
  }
  const openAction = (kind: LeadAction, ids: number[]) => { if (ids.length) setDialog({ kind, ids }); };
  const allColumns = useMemo<ColumnDef<Lead>[]>(() => [...new Set([...Object.keys(nameColumnLabels), 'stage', 'owner', 'phone', 'lastActivity', ...baseColumns, 'telegram'])].map(key => ({
    id: key, header: nameColumnLabels[key as keyof typeof nameColumnLabels] ?? labels[key as Column], size: key === 'name' ? 280 : key === 'owner' ? 240 : 175,
    accessorFn: lead => key in nameColumnLabels ? lead.name : key === 'lastActivity' ? leadActivityTime(getState(), lead.id) ?? 0 : lead[key as keyof Lead],
    cell: ({ row }) => {
      const lead = row.original;
      if (key in nameColumnLabels) return <a className="lab-candidate-link" title={lead.name || undefined} href={`${LAB_LEADS}?funnel=${encodeURIComponent(getState().leads[lead.id]?.funnelId ?? '')}&lead=${lead.id}`} onClick={event => {
        event.stopPropagation();
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); setViewed(lead.id);
      }}>{lead.name}</a>;
      if (key === 'stage') return <LeadStageCell lead={lead} onSaved={notifyLeadAction} onArchive={() => openAction('archive', [lead.id])} onReject={initialStage => setDialog({ kind: 'stage', ids: [lead.id], initialStage })} />;
      if (key === 'owner') return <LeadOwnerCell asSelect size={Size.Xs} lead={lead} onSaved={notifyLeadAction} />;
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
  useEffect(() => {
    setSelection({});
    return () => {
      if (actionNotification.current) closeNotification(actionNotification.current);
      actionNotification.current = null;
    };
  }, [funnelId]);
  const rowActions = (lead: Lead) => [
    ...(lead.technical || state.leads[lead.id]?.closureReason === 'transferred' ? [] : lead.archived
      ? [
        { value: 'restore', label: 'Восстановить', onClick: () => openAction('restore', [lead.id]) },
      ]
      : [
        { value: 'owner', label: 'Назначить ответственного', onClick: () => openAction('owner', [lead.id]) },
        { value: 'stage', label: 'Изменить статус', onClick: () => openAction('stage', [lead.id]) },
        { value: 'archive', label: archiveActionLabel, onClick: () => openAction('archive', [lead.id]) },
      ]),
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
        <FilterSelect size={Size.Xs} label="Вакансия" value={filterDraft.vacancy || '__all'} options={[
          { value: '__all', label: 'Все вакансии' },
          ...vacancyLinks.map(item => ({ value: item.id, label: item.title })),
        ]} onChange={value => setFilterDraft({ ...filterDraft, vacancy: value === '__all' ? '' : value })} />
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
          <Button size={Size.Sm} type={Type.Flat} color={Color.Inverse} onClick={() => setFilterDraft({ ...defaultFilters, vacancy: '' })}>Сбросить</Button>
          <Button size={Size.Sm} disabled={!!draftActivityError} onClick={applyFilters}>Применить</Button>
        </div>
      </Popover.Content>
    </Popover.Portal>}
  </Popover.Root>;
  // Оболочка — AppShellKit снаружи (screen.tsx): тот же Header/Sidebar, что у шаблона КК.
  if (!ready) return <Text>Загружаем воронки…</Text>;
  if (!funnel) return <Text>В этом процессе пока нет воронок с лидами.</Text>;
  const columnOptions = allColumns.map(column => ({ id: String(column.id), label: String(column.header) }));
  const availableColumns = columnOptions.map(column => column.id);
  const baseColumnIds = resolveLeadColumnIds(availableColumns, config.columns);
  const tableColumnIds = resolveLeadColumnIds(availableColumns, baseColumnIds, activePreset?.columns);
  const chatColumn: ColumnDef<Lead> = {
    id: 'hhChat', header: 'Чат', size: 120, enableSorting: false,
    cell: ({ row }) => <div onClick={event => event.stopPropagation()}><ButtonDrop type={Type.Flat} color={Color.Secondary} size={Size.Xs} placeholder="Чат"
      items={[{ value: 'hh', label: 'HeadHunter', onClick: () => openChat(row.original) }]} /></div>,
  };
  const visibleColumns = tableColumnIds.flatMap(id => allColumns.filter(column => column.id === id));
  const nameIndex = visibleColumns.findIndex(column => column.id === 'name');
  if (nameIndex >= 0) visibleColumns.splice(nameIndex + 1, 0, chatColumn);
  const filterError = activityError || invalidPreset;
  const displayedLeads = filterError ? [] : visible;
  const emptyState = <div className="lab-empty-actions">
    {invalidPreset && <Text>В фильтре есть недоступное поле или невалидное условие.</Text>}
    {activityError && <Text>Период активности задан некорректно.</Text>}
    {!filterError && <Text>{filtered ? 'Лиды не найдены. Измените поиск или условия фильтра.' : 'Здесь пока нет лидов'}</Text>}
    {invalidPreset && activePreset && <Button type={Type.Flat} onClick={() => setSettingsPanel({ presetId: activePreset.id })}>Исправить фильтр</Button>}
    {activityError && <Button type={Type.Flat} onClick={openFilters}>Исправить период</Button>}
    {filtered ? <Button type={Type.Flat} onClick={reset}>Показать всех лидов</Button>
      : canCreate && <Button iconLeft={Plus} onClick={() => setCreateOpen(true)}>Создать первого лида</Button>}
  </div>;
  const presetTabs = getPresetTabs(config.presets, config.allTabIndex)
    .filter(({ id }) => !config.hiddenPresetIds?.includes(id))
    .map(({ id, label, preset }) => {
      const rightSlot = id === activePreset?.id && <span className="lab-preset-tab-action-space" aria-hidden="true" />;
      const invalid = activityError || preset?.conditions.some(condition => conditionError(condition, findFilterField(fields, condition.field)));
      if (invalid) return { value: id, label, counter: '—', rightSlot };
      const count = visibleLeads(state, leads, { ...config, active: preset?.id ?? null }, fields).length;
      return { value: id, label, rightSlot, counterProps: { count, size: Size.Sm, variant: CounterVariant.Neutral, className: 'lab-preset-counter' } };
    });
  function selectPresetTab(id: string) {
    const selected = id === allLeadsTab ? null : id;
    if (selected === config.active) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && presetBar.current) {
      // TabsOverflow reads the button bounds for its underline, so move only the tab contents.
      const elements = presetBar.current.querySelectorAll<HTMLElement>([
        ':scope > .lab-preset-tabs > button[aria-selected] > span',
        ':scope > .lab-preset-tabs > .lab-preset-tab-with-actions > button[aria-selected] > span',
        ':scope > .lab-preset-tabs > button[aria-haspopup]',
        ':scope > :is(.lab-leads-preset-separator, .lab-leads-preset-settings)',
      ].join(', '));
      previousTabPositions.current = new Map(Array.from(elements, element => [element, element.getBoundingClientRect().left]));
    }
    update({ active: selected });
  }

  const tabs = presetTabs.length > 0 && <TabsOverflow className="lab-preset-tabs" aria-label="Сохранённые фильтры"
    size={Size.Md} moreLabel="Ещё" items={presetTabs}
    value={activePreset?.id ?? allLeadsTab} onValueChange={selectPresetTab}
    itemWrapper={({ item, children }) => item.value === allLeadsTab ? children : <div className="lab-preset-tab-with-actions">
      {children}
      {item.value === activePreset?.id && <PresetTabActions label={String(item.label)} onAction={(action, trigger) => {
        presetActionTrigger.current = trigger;
        setSettingsPanel(action === 'edit' ? { presetId: item.value } : { deleteId: item.value });
      }} />}
    </div>} />;
  function openPresetSettings(create = false) {
    settingsMenuAction.current = true;
    setSettingsMenuOpen(false);
    setSettingsPanel(create ? { create: true } : {});
  }
  const settingsMenu = <KitPopover open={settingsMenuOpen} onOpenChange={open => {
    if (open) settingsMenuAction.current = false;
    setSettingsMenuOpen(open);
  }}>
    <KitPopover.Trigger>
      <IconButton ref={settingsTrigger} className="lab-leads-preset-settings" icon={Settings} iconSize={20} size={Size.Md} type="ghost" color={Color.Secondary}
        aria-label="Настройка таблицы" title="Настройка таблицы" />
    </KitPopover.Trigger>
    <KitPopover.Content className="lab-preset-menu" align="start" sideOffset={6} aria-label="Действия с пресетами"
      onCloseAutoFocus={event => { if (settingsMenuAction.current) event.preventDefault(); }}>
      <KitPopover.Surface className="lab-preset-menu-actions">
        <ListItem size={Size.Sm} iconLeft={Plus} onClick={() => openPresetSettings(true)}>Создать пресет</ListItem>
        <ListItem size={Size.Sm} iconLeft={SlidersHorizontal} disabled={!config.presets.length}
          onClick={() => openPresetSettings()}>Порядок пресетов</ListItem>
      </KitPopover.Surface>
    </KitPopover.Content>
  </KitPopover>;
  const vacancyName = vacancyLinks.find(item => item.id === vacancyId)?.title;
  const filterChips = [
    { field: 'Вакансия', label: vacancyName, clear: clearVacancy },
    { field: 'Ответственный', label: config.owner === '__unassigned' ? 'Не назначен' : config.owner, clear: () => update({ owner: '' }) },
    { field: 'Этап', label: config.stage === 'archive' ? 'Архив' : config.stage, clear: () => update({ stage: '' }) },
    { field: 'Период активности', label: config.activity.mode === 'range' ? `${config.activity.from} — ${config.activity.to}`
        : config.activity.mode === 'recent' ? `За ${config.activity.days} дней` : '', clear: () => update({ activity: { mode: 'all' } }) },
  ].filter(chip => chip.label);
  const toolbar = <div className="lab-workspace-toolbar">
      <div className="lab-leads-toolbar" role="region" aria-label="Панель лидов">
        <div ref={presetBar} className="lab-leads-toolbar-presets">
          {tabs}
          {tabs && <Separator className="lab-leads-preset-separator" aria-hidden="true" />}
          {settingsMenu}
        </div>
        <div className="lab-leads-toolbar-main lab-funnels-toolbar-main">
          <div className="lab-leads-toolbar-search lab-applied-filters">
            <div className="lab-search"><SearchAutocomplete className="lab-search-input" aria-label="Поиск лидов" placeholder="Телефон, Telegram, ФИО или ID" value={config.query} onValueChange={query => update({ query })} /></div>
            {quickFilters}
            {filterChips.map(chip => <Chips key={chip.field} size={Size.Sm} iconRight={X} onClick={chip.clear}
              aria-label={`Снять фильтр «${chip.field}»: ${chip.label}`} title={`${chip.field}: ${chip.label}`}>
              <span className="block truncate">{chip.label}</span>
            </Chips>)}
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
            {canCreate && <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={() => setCreateOpen(true)}>Создать лида</Button>}
          </div>
        </div>
      </div>
      </div>;
  return (
    <div className={`lab-workspace${mode === 'kanban' ? ' lab-workspace-kanban' : ''}`}>
      {mode === 'table' ? <Table toolbarSlot={toolbar} className="lab-leads-table" data={displayedLeads} columns={visibleColumns} getRowId={lead => String(lead.id)} striped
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
              hasActive={active.length > 0} hasArchived={archived.length > 0} statusOptions={leadStatusOptions(state, funnel, active)}
              owners={[...owners, ...Object.values(state.leads).map(lead => lead.owner)]}
              onApply={(kind, value) => {
                const ids = kind === 'restore' ? archived : active;
                if (kind === 'restore' || kind === 'archive' || (kind === 'stage' && value === archiveStatus)) {
                  openAction(kind === 'restore' ? 'restore' : 'archive', ids);
                  return;
                }
                try {
                  if (kind === 'stage' && funnel.stages.some(stage => stage.id === value && stage.rejectionStage)) {
                    setDialog({ kind, ids, initialStage: value }); return;
                  }
                  let result: ReturnType<typeof applyLeadAction> | undefined;
                  const undo = undoableTransaction(getState, transact, next => { result = applyLeadAction(next, { kind, ids, value, comment: '' }); });
                  if (result) finishAction(result, result.done.length ? undo : undefined);
                } catch (cause) { showNotification((cause as Error).message, 'error'); }
              }} />;
          },
        }}
        sorting={config.sorting} onSortingChange={next => update({ sorting: typeof next === 'function' ? next(config.sorting) : next })}
        enableColumnFilters={false} enableGlobalFilter={false} stickyHeader onRowClick={row => setViewed(row.original.id)} rowActions={row => rowActions(row.original)}
        emptyState={emptyState} />
      : <>{toolbar}{filtered && displayedLeads.length === 0 ? emptyState
        : <LeadKanban funnelId={funnel.id} leads={displayedLeads} stages={funnel.stages} hideEmptyStages={filtered} onOpen={setViewed} onCreate={canCreate ? () => setCreateOpen(true) : undefined} startStageId={funnel.startStageId} rowActions={rowActions} onOwnerSaved={notifyLeadAction} onReject={(id, initialStage) => setDialog({ kind: 'stage', ids: [id], initialStage })} />}</>}
      {canCreate && createOpen && <CreateLead funnelId={funnel.id} onClose={() => setCreateOpen(false)} onCreated={finishCreation} onOpen={setViewed} />}
      {dialog && <ActionDialog key={dialog.kind + dialog.ids.join(',')} {...dialog} statusOptions={leadStatusOptions(state, funnel, dialog.ids)} onClose={() => setDialog(null)} onDone={finishAction} />}
      {settingsPanel && <FiltersPanel key={funnel.id} startCreating={settingsPanel.create} initialEditId={settingsPanel.presetId} initialDeleteId={settingsPanel.deleteId} presets={config.presets} hiddenPresetIds={config.hiddenPresetIds} allTabIndex={config.allTabIndex} active={config.active}
        fields={fields} baseColumns={baseColumnIds} columnOptions={columnOptions} onUpdate={update} onClose={() => {
          setSettingsPanel(null);
          const trigger = presetActionTrigger.current;
          if (trigger) requestAnimationFrame(() => (trigger.isConnected ? trigger : settingsTrigger.current)?.focus({ preventScroll: true }));
          else if (settingsMenuAction.current) settingsTrigger.current?.focus({ preventScroll: true });
          presetActionTrigger.current = null;
          settingsMenuAction.current = false;
        }} />}
      {chats.length > 0 && <div className="hh-chat-dock" role="region" aria-label="Открытые чаты">
        {chats.map(chat => <LeadChat key={chat.id} {...chat}
          onClose={() => setChats(current => current.filter(item => item.id !== chat.id))} />)}
      </div>}
      {viewed !== null && <CandidateDialog key={viewed} leadId={viewed} onClose={() => setViewed(null)} />}
    </div>
  );
}
