import type { FunnelConfig, HrmState, StageDefinition } from '../../lib/hrm/model.ts';
import type { Lead } from '../../app/proto/lidy/crud-lidov/data.ts';
import type { Condition } from '../../app/proto/lidy/crud-lidov/conditions.ts';
import { conditionError, findFilterField, matchFilterCondition, type FilterField } from '../../app/proto/lidy/crud-lidov/filter-model.ts';
import { projectLead } from '../../lib/hrm/selectors.ts';
import { addEvent, importProjection } from '../../lib/hrm/commands.ts';
import { prepareLeadStageChange, restoreLeadStage } from '../../app/proto/lidy/crud-lidov/lead-actions.ts';
import { outgoingStages } from '../../lib/hrm/stage-transitions.ts';
import { eventFromLeadChange } from '../../app/proto/lidy/istoriya-lida/model.ts';
import { leadActivityTime, matchesActivity, type ActivityFilter } from '../../lib/hrm/activity.ts';
import { normalizePhone, normalizeTelegram } from '../../lib/hrm/contacts.ts';

export type Preset = { id: string; name: string; conditions: Condition[]; includeArchive: boolean; columns?: string[] };
export const allLeadsTab = '__all_leads__';
export const nameColumnLabels = { name: 'ФИО' };
export const isLegacyNameColumn = (id: string) => ['lastName', 'firstName', 'middleName'].includes(id);
export function leadNameParts(name: string) {
  const [lastName = '', firstName = '', ...middleName] = name.trim().split(/\s+/);
  return { lastName, firstName, middleName: middleName.join(' ') };
}
export function migrateNameColumns(columns: string[]) {
  return [...new Set(columns.map(id => isLegacyNameColumn(id) ? 'name' : id))];
}
export type Workspace = { presets: Preset[]; hiddenPresetIds?: string[]; allTabIndex?: number; stagePresetsInitialized?: true; stagePresetChipsHidden?: true; stageColumnInitialized?: true; active: string | null; stage: string; activity: ActivityFilter; columns: string[]; query: string; owner: string; sorting: { id: string; desc: boolean }[] };
const defaultColumns = ['name', 'stage', 'owner', 'phone', 'source', 'city', 'lastActivity'];
export const initialWorkspace = (): Workspace => ({
  presets: [], active: null, stage: '', activity: { mode: 'all' },
  stageColumnInitialized: true, columns: [...defaultColumns], query: '', owner: '', sorting: [],
});

export function getPresetTabs(presets: Preset[], allTabIndex = 0) {
  const tabs: { id: string; label: string; preset?: Preset }[] = presets.map(preset => ({ id: preset.id, label: preset.name, preset }));
  tabs.splice(allTabIndex, 0, { id: allLeadsTab, label: 'Все' });
  return tabs;
}

export function fallbackActivePresetId(presets: Preset[], hiddenPresetIds: string[] = []) {
  if (!hiddenPresetIds.includes(allLeadsTab)) return null;
  return presets.find(preset => !hiddenPresetIds.includes(preset.id))?.id ?? null;
}

export function resolveLeadColumnIds(available: readonly string[], base: string[], preset?: string[]) {
  for (const columns of [preset, base, defaultColumns, available]) {
    const resolved = [...new Set(columns)].filter(id => available.includes(id));
    if (resolved.length) return resolved;
  }
  return [];
}

const isStagePreset = (id: string) => id.startsWith('initial-preset:');
function hideStagePresetChips(workspace: Workspace): Workspace {
  if (workspace.stagePresetChipsHidden) return workspace;
  const autoIds = workspace.presets.filter(preset => isStagePreset(preset.id)).map(preset => preset.id);
  return {
    ...workspace,
    hiddenPresetIds: [...new Set([...(workspace.hiddenPresetIds ?? []), ...autoIds])],
    active: workspace.active && autoIds.includes(workspace.active) ? null : workspace.active,
    stagePresetChipsHidden: true,
  };
}
export function initializeStagePresets(workspace: Workspace, stages: readonly StageDefinition[]): Workspace {
  if (workspace.stagePresetsInitialized) return hideStagePresetChips(workspace);
  const defaults: Preset[] = [
    { id: 'initial-preset:work', name: 'В работе', conditions: [], includeArchive: false },
    ...stages.slice().sort((a, b) => a.order - b.order).map<Preset>(stage => ({
      id: `initial-preset:stage:${stage.id}`, name: stage.title,
      conditions: [{ field: 'stage', op: 'equal', value: stage.title }], includeArchive: false,
    })),
    { id: 'initial-preset:archive', name: 'Архив', conditions: [{ field: 'stage', op: 'equal', value: 'Архив' }], includeArchive: true },
  ];
  const existingNames = new Set(workspace.presets.map(preset => preset.name.trim().toLocaleLowerCase('ru-RU')));
  const missing = defaults.filter(preset => {
    const key = preset.name.trim().toLocaleLowerCase('ru-RU');
    if (existingNames.has(key)) return false;
    existingNames.add(key);
    return true;
  });
  return hideStagePresetChips({ ...workspace, presets: [...missing, ...workspace.presets], stagePresetsInitialized: true });
}
export function presetError(preset: Preset, fields: FilterField[]) {
  if (!preset.name.trim()) return 'Укажите название фильтра.';
  if (preset.name.trim().length > 100) return 'Название — не более 100 символов.';
  return preset.conditions.map(c => conditionError(c, findFilterField(fields, c.field))).find(Boolean);
}
export function presetIncludesArchive(preset: Preset | undefined, fields: FilterField[]) {
  return !!preset && (preset.includeArchive || preset.conditions.some(condition => {
    if (findFilterField(fields, condition.field)?.key !== 'stage') return false;
    const archive = (value: string) => value.trim().toLocaleLowerCase('ru-RU') === 'архив';
    return condition.op === 'equal' && archive(condition.value ?? '')
      || condition.op === 'in' && !!condition.values?.some(archive);
  }));
}
export function matchesPreset(lead: Lead, preset: Preset | undefined, fields: FilterField[], archiveOnly = false) {
  if (archiveOnly ? !lead.archived : lead.archived && !presetIncludesArchive(preset, fields)) return false;
  return !preset || preset.conditions.every(c => matchFilterCondition(lead, c, fields));
}
export function matchesLeadSearch(lead: Lead, input: string) {
  const query = input.trim().toLocaleLowerCase();
  if (query.length < 2) return true;
  if (/^#\d+$/.test(query)) return lead.id === Number(query.slice(1));
  const normalizeName = (value: string) => value.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const name = normalizeName(lead.name);
  if (normalizeName(query).split(/\s+/).every(part => name.includes(part))) return true;
  if ([lead.id, lead.name, lead.phone, lead.email, lead.telegram, lead.city].some(value => String(value ?? '').toLocaleLowerCase().includes(query))) return true;
  if (/^[+\d\s().-]+$/.test(query)) {
    const digits = query.replace(/\D/g, '');
    if (digits.length >= 2 && (normalizePhone(lead.phone) ?? lead.phone.replace(/\D/g, '')).includes(normalizePhone(query) ?? digits)) return true;
  }
  const telegram = query.replace(/^(?:https?:\/\/)?(?:www\.)?t\.me\//, '').replace(/^@/, '').replace(/\/$/, '');
  const handle = normalizeTelegram(lead.telegram);
  return telegram.length >= 2 && /^[a-z0-9_]+$/.test(telegram) && !!handle && handle.includes(telegram);
}
export function visibleLeads(state: HrmState, leads: Lead[], workspace: Workspace, fields: FilterField[]) {
  const preset = workspace.presets.find(p => p.id === workspace.active);
  return leads.filter(lead => matchesPreset(lead, preset, fields, workspace.stage === 'archive')
    && (!workspace.stage || workspace.stage === 'archive' || lead.stage === workspace.stage)
    && (!workspace.owner || (workspace.owner === '__unassigned' ? !lead.owner : lead.owner === workspace.owner))
    && matchesLeadSearch(lead, workspace.query)
    && matchesActivity(leadActivityTime(state, lead.id), workspace.activity));
}

export type LeadAction = 'owner' | 'stage' | 'archive' | 'restore';
export type KanbanPosition = { leadId: number; edge: 'before' | 'after' } | null;

function kanbanColumnKey(funnelId: string, stageId: string) {
  return JSON.stringify([funnelId, stageId]);
}

export function orderKanbanCards<T extends { id: number }>(items: T[], state: HrmState, funnelId: string, stageId: string) {
  const order = state.kanbanOrder?.[kanbanColumnKey(funnelId, stageId)];
  if (!order) return items;
  const positions = new Map(order.map((id, index) => [id, index]));
  return items.slice().sort((a, b) => (positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length));
}

export function moveKanbanLead(state: HrmState, funnelId: string, stageId: string, id: number, position: KanbanPosition) {
  const lead = state.leads[id];
  const stage = state.funnels.find(funnel => funnel.id === funnelId)?.stages.find(item => item.id === stageId);
  if (!lead?.active || lead.funnelId !== funnelId || lead.archived || lead.technical || !stage || stage.archiveStage) {
    throw new Error('Перемещение лида недоступно.');
  }

  const destination = Object.values(state.leads).filter(item =>
    item.funnelId === funnelId && item.stageId === stageId && !item.archived && item.id !== id);
  const order = orderKanbanCards(destination, state, funnelId, stageId).map(item => item.id);
  const anchorIndex = position ? order.indexOf(position.leadId) : -1;
  if (position && anchorIndex === -1) throw new Error('Порядок карточек изменился. Повторите перенос.');

  if (lead.stageId !== stageId) {
    const sourceKey = kanbanColumnKey(funnelId, lead.stageId);
    const result = applyLeadAction(state, { kind: 'stage', ids: [id], value: stage.id, comment: '' });
    if (result.failures.length) throw new Error(result.failures.join(' '));
    if (lead.stageId !== stageId) throw new Error('Перемещение лида недоступно.');
    const savedOrder = state.kanbanOrder;
    if (savedOrder?.[sourceKey]) savedOrder[sourceKey] = savedOrder[sourceKey].filter(leadId => leadId !== id);
  }

  order.splice(position ? anchorIndex + Number(position.edge === 'after') : order.length, 0, id);
  state.kanbanOrder ??= {};
  state.kanbanOrder[kanbanColumnKey(funnelId, stageId)] = order;
}

export const archiveStatus = '__archive_status__';
export const archiveActionLabel = 'Перенести в архив';
export const archiveReasons = ['Отказ кандидата', 'Не подходит по требованиям', 'Не выходит на связь', 'Другое'];
export function archiveStatusLabel(funnel?: FunnelConfig) {
  const stage = funnel?.stages.find(item => item.archiveStage);
  return stage ? `Архивный · ${stage.title}` : 'Архивный';
}
export function leadStatusOptions(state: HrmState, funnel: FunnelConfig, ids: number[]) {
  const sources = new Set(ids.flatMap(id => {
    const lead = state.leads[id];
    return lead?.active && !lead.archived && !lead.technical && !lead.closureReason && lead.funnelId === funnel.id ? [lead.stageId] : [];
  }));
  if (!sources.size) return [];
  const destinations = new Map([...sources].flatMap(source => outgoingStages(funnel, source).map(stage => [stage.id, stage] as const)));
  return [
    ...[...destinations.values()].sort((a, b) => a.order - b.order).map(stage => ({ value: stage.id, label: stage.title })),
    { value: archiveStatus, label: archiveStatusLabel(funnel) },
  ];
}

export type ActionInput = { kind: LeadAction; ids: number[]; value: string; comment: string };
/** One shared-store transaction; invalid rows are reported without blocking valid rows. */
export function applyLeadAction(state: HrmState, input: ActionInput) {
  if (!input.ids.length) throw new Error('Выберите лидов.');
  if (input.kind === 'stage' && !input.value) throw new Error('Выберите этап.');
  if (input.comment.length > 512) throw new Error('Комментарий — не более 512 символов.');
  if (input.kind === 'archive' && !input.value) throw new Error('Выберите причину архивирования.');
  if (input.kind === 'archive' && input.value === 'Другое' && !input.comment.trim()) throw new Error('Добавьте комментарий к причине «Другое».');
  const done: number[] = [], failures: string[] = [];
  for (const id of [...new Set(input.ids)]) {
    const record = state.leads[id];
    const before = record && projectLead(state, record);
    const blocked = !record ? 'Лид не найден.' : record.technical ? 'Технический архив доступен только для просмотра.' : record.closureReason === 'transferred' ? 'Участие завершено переводом.' : input.kind !== 'restore' && record.archived ? 'Сначала восстановите лида из архива.' : input.kind === 'restore' && !record.archived ? 'Лид уже в работе.' : null;
    if (blocked || !before) { failures.push(`${before?.name ?? id}: ${blocked}`); continue; }
    let after = { ...before };
    let stageChange: Parameters<typeof importProjection>[2];
    if (input.kind === 'stage' || input.kind === 'restore') {
      const restore = input.kind === 'restore';
      const stageId = restore ? restoreLeadStage(state, id)?.id : input.value;
      if (!stageId) { failures.push(`${before.name}: Сначала добавьте рабочий этап в воронку.`); continue; }
      const result = prepareLeadStageChange(state, before, stageId, restore);
      if (result.error) { failures.push(`${before.name}: ${result.error}`); continue; }
      const target = state.funnels.find(funnel => funnel.id === record.funnelId)?.stages.find(stage => stage.id === stageId);
      const rejectionReason = restore ? record.rejectionReason : input.comment.trim();
      if (target?.rejectionStage && stageId !== record.stageId && !rejectionReason) {
        failures.push(`${before.name}: Укажите причину отказа до 512 символов.`);
        continue;
      }
      after = result.lead;
      stageChange = { id: stageId, restore, rejectionReason };
    } else if (input.kind === 'owner') after.owner = input.value;
    else after = { ...before, archived: true, stage: 'Архив', previous: before.stage, reason: input.value + (input.comment.trim() ? ' · ' + input.comment.trim() : '') };
    // Changes and event go through the same domain functions as the original screen.
    importProjection(state, after as unknown as Record<string, unknown>, stageChange);
    const event = eventFromLeadChange(before, after, input.kind === 'archive' ? 'exclude' : input.kind, input.comment.trim());
    if (event) addEvent(state, event, id);
    done.push(id);
  }
  return { done, failures };
}
