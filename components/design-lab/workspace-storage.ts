import type { Workspace } from './lead-model.ts';
import { fallbackActivePresetId, isLegacyNameColumn, migrateNameColumns } from './lead-model.ts';

export const WORKSPACE_KEY = 'hrm:design-lab:workspaces:v1';
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(v => typeof v === 'string');
const operators = new Set(['in', 'notin', 'filled', 'empty', 'contains', 'notcontains', 'equal', 'not', 'greater', 'less', 'between']);

/** Reject malformed local preferences without touching the shared candidate store. */
export function readWorkspaces(raw: string | null): Record<string, Workspace> {
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (!object(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, w]) => {
      if (!object(w) || typeof w.query !== 'string' || typeof w.owner !== 'string' || typeof w.stage !== 'string' || !(w.active === null || typeof w.active === 'string') || !strings(w.columns)) return false;
      if (w.stagePresetsInitialized !== undefined && w.stagePresetsInitialized !== true) return false;
      if (w.stagePresetChipsHidden !== undefined && w.stagePresetChipsHidden !== true) return false;
      if (w.hiddenPresetIds !== undefined && !strings(w.hiddenPresetIds)) return false;
      if (!Array.isArray(w.sorting) || !w.sorting.every(s => object(s) && typeof s.id === 'string' && typeof s.desc === 'boolean')) return false;
      const a = w.activity;
      if (!object(a) || !(a.mode === 'all' || a.mode === 'recent' && [7, 14, 30].includes(Number(a.days)) || a.mode === 'range' && typeof a.from === 'string' && typeof a.to === 'string')) return false;
      return Array.isArray(w.presets) && w.presets.every(p => object(p) && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.includeArchive === 'boolean' && Array.isArray(p.conditions) && p.conditions.every(c => object(c) && typeof c.field === 'string' && typeof c.op === 'string' && operators.has(c.op) && ['value', 'from', 'to'].every(k => c[k] === undefined || typeof c[k] === 'string') && (c.values === undefined || strings(c.values))));
    }).map(([id, value]) => {
      const workspace = value as Workspace;
      const presets = workspace.presets.map(({ columns, ...preset }) => {
        const migrated = strings(columns) ? migrateNameColumns(columns) : [];
        return migrated.length ? { ...preset, columns: migrated } : preset;
      });
      const index = workspace.allTabIndex;
      const allTabIndex = typeof index === 'number' && Number.isInteger(index) ? Math.max(0, Math.min(index, presets.length)) : undefined;
      const active = workspace.active && (!presets.some(preset => preset.id === workspace.active) || workspace.hiddenPresetIds?.includes(workspace.active))
        ? fallbackActivePresetId(presets, workspace.hiddenPresetIds) : workspace.active;
      const columns = migrateNameColumns(workspace.columns);
      if (workspace.stageColumnInitialized !== true && columns.length && !columns.includes('stage')) columns.splice(columns.indexOf('name') + 1, 0, 'stage');
      return [id, { ...workspace, presets, allTabIndex, active, stageColumnInitialized: true, columns, sorting: workspace.sorting.map(sort => isLegacyNameColumn(sort.id) ? { ...sort, id: 'name' } : sort).filter((sort, index, sorts) => sorts.findIndex(item => item.id === sort.id) === index) }];
    })) as Record<string, Workspace>;
  } catch { return {}; }
}
