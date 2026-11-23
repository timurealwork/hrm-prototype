import { ensureHiringDemo } from '../automation/hiring-demo.ts';
import { ensureCandidateReview } from '../automation/candidate-review.ts';
import { createSeed, enrichMatchDemo, seedStageGraph } from './seed.ts';
import { definitionForLabel } from './field-registry.ts';
import { normalizeTemplates, addTemplateFields, importTemplates } from './compat.ts';
import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS } from './programs.ts';
import type { TemplateState } from '../../app/proto/kartochka-kandidata/vybor-protsessov-1s/data.ts';
import type { HrmState } from './model.ts';
import type { Card } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
import { unpackWorkspace } from './storage.ts';
export const STORAGE_KEY = 'hrm:workspace:v1';
export const LEGACY_KEYS = ['hrm:t39:kk:v3', 'hrm:t58:biblioteka:v1', 'hrm:t58:processes:v1'] as const;
export function migrateLegacy(read: (key: string) => string | null): HrmState {
  const saved = read(STORAGE_KEY);
  if (saved) {
    const state = unpackWorkspace(saved);
    if (state.version !== 1 || !state.candidates || !state.leads || !state.definitions || !state.funnels || !state.templates) throw new Error('Не удалось прочитать сохранённые данные. Исходные данные в браузере сохранены.');
    enrichMatchDemo(state);
    importMainState(state, read, true);
    ensureHiringDemo(state);
    ensureCandidateReview(state);
    for (const funnel of state.funnels) funnel.graph ??= seedStageGraph(funnel);
    return state;
  }
  const state = createSeed();
  for (const key of LEGACY_KEYS) {
    const raw = read(key); if (!raw) continue;
    let data: Record<string, unknown>; try { data = JSON.parse(raw); } catch { state.legacy[key] = raw; continue; }
    state.legacy[key] = data;
    if (key === LEGACY_KEYS[0] && Array.isArray(data.cards)) {
      state.templates = structuredClone(data.cards as Card[]); if (Array.isArray(data.trash)) state.trash = structuredClone(data.trash) as HrmState['trash'];
    }
    if (key === LEGACY_KEYS[1]) {
      const additions = data.added as Record<string, string[]> | undefined;
      for (const [id, ids] of Object.entries(additions ?? {})) {
        const card = state.templates.find(c => c.id === id); if (!card) continue;
        for (const fieldId of ids) {
          if (card.tabs.some(t => t.groups.some(g => g.fields.some(f => (f.fieldId ?? f.libraryId ?? definitionForLabel(state.definitions, f.label)?.id) === fieldId)))) continue;
          if (card.detached?.some(item => (item.field.fieldId ?? item.field.libraryId ?? definitionForLabel(state.definitions, item.field.label)?.id) === fieldId)) continue;
          const d = state.definitions[fieldId]; if (!d) continue;
          let tab = card.tabs[0]; if (!tab) { tab = { title: 'Основное', groups: [] }; card.tabs.push(tab); }
          let group = tab.groups[0]; if (!group) { group = { title: 'Основное', fields: [] }; tab.groups.push(group); }
          group.fields.push({ label: d.label, fieldId, libraryId: fieldId, visible: true, required: false });
        }
      }
      state.views = { ...state.views, ...data.views as Record<string, string> };
    }
    if (key === LEGACY_KEYS[2] && Array.isArray(data.templates)) {
      for (const template of data.templates as { id: string; fields: { label: string; place: string }[]; connected: string[]; warned: Record<string, string> }[]) {
        state.connections[template.id] = template.connected; state.processWarnings[template.id] = template.warned;
        const card = state.templates.find(c => c.id === template.id); if (!card) continue;
        for (const field of template.fields) {
          const def = definitionForLabel(state.definitions, field.label);
          if (!def || card.tabs.some(t => t.groups.some(g => g.fields.some(f => (f.fieldId ?? f.libraryId) === def.id || f.label === field.label)))) continue;
          if (card.detached?.some(d => d.field.fieldId === def.id || d.field.label === field.label)) continue;
          const [tabName, groupName] = field.place.split(' › '); let tab = card.tabs.find(t => t.title === tabName); if (!tab) { tab = { title: tabName || 'Основное', groups: [] }; card.tabs.push(tab); }
          let group = tab.groups.find(g => g.title === groupName); if (!group) { group = { title: groupName || 'Основное', fields: [] }; tab.groups.push(group); }
          group.fields.push({ label: def.label, fieldId: def.id, libraryId: def.id, visible: true, required: false });
        }
      }
    }
  }
  for (const card of state.templates) for (const tab of card.tabs) for (const group of tab.groups) for (const field of group.fields) {
    field.fieldId ??= field.libraryId ?? definitionForLabel(state.definitions, field.label)?.id ?? 'legacy:' + card.id + ':' + tab.title + ':' + group.title + ':' + field.label;
    if (!state.definitions[field.fieldId]) state.definitions[field.fieldId] = { id: field.fieldId, key: field.fieldId, label: field.label, type: 'text', scope: 'lead', source: '1c', section: group.title };
  }
  importMainState(state, read, false);
  ensureHiringDemo(state);
  ensureCandidateReview(state);
  return state;
}
/** Приоритет у уже сохранённой модели Boris. Импорт main идёт однократно, оригиналы остаются доступными. */
function importMainState(s: HrmState, read: (key: string) => string | null, hasWorkspace: boolean) {
  for (const funnel of s.funnels) if (funnel.programId === 'p-a') funnel.programId = DEFAULT_PROGRAM_ID;
  const cardsKey = 'hrm:t39:kk:v4';
  const load = (key: string): Record<string, unknown> | undefined => {
    if (Object.hasOwn(s.legacy, key)) return;
    const raw = read(key); if (!raw) return;
    try { const data = JSON.parse(raw); s.legacy[key] = structuredClone(data); return data && typeof data === 'object' ? data : undefined; }
    catch { s.legacy[key] = raw; }
  };
  const cards = load(cardsKey);
  if (cards && Array.isArray(cards.cards)) {
    if (!hasWorkspace) s.templates = structuredClone(cards.cards as Card[]);
    else for (const card of cards.cards as Card[]) if (!s.templates.some(c => c.id === card.id) && !s.trash.some(t => t.card.id === card.id)) s.templates.push(structuredClone(card));
    if (Array.isArray(cards.trash)) for (const item of cards.trash as HrmState['trash']) if (!s.trash.some(t => t.card.id === item.card.id) && !s.templates.some(c => c.id === item.card.id)) s.trash.push(structuredClone(item));
  }
  normalizeTemplates(s);
  for (const program of HRM_PROGRAMS) {
    const templates = s.templates.filter(c => c.programId === program.id);
    // Старый main использовал kk-1..kk-5 внутри каждого пространства; соответствие фиксировано порядком seed.
    const templateId = (id: string) => templates.some(c => c.id === id) ? id : templates[Number(id.replace('kk-', '')) - 1]?.id;
    const library = load('hrm:t58:biblioteka:v2:' + program.id);
    if (library) {
      for (const [oldId, ids] of Object.entries((library.added ?? {}) as Record<string, string[]>)) {
        const id = templateId(oldId), card = s.templates.find(c => c.id === id); if (!id || !card) continue;
        for (const fieldId of ids) {
          const known = card.tabs.some(t => t.groups.some(g => g.fields.some(f => (f.fieldId ?? f.libraryId) === fieldId))) || card.detached?.some(d => (d.field.fieldId ?? d.field.libraryId) === fieldId);
          if (!known) addTemplateFields(s, id, [{ id: fieldId }]);
        }
      }
      for (const [id, view] of Object.entries((library.views ?? {}) as Record<string, string>)) s.views[program.id + ':' + id] ??= view;
    }
    const processes = load('hrm:t58:processes:v2:' + program.id);
    if (processes && Array.isArray(processes.templates)) {
      const imported = (processes.templates as TemplateState[]).flatMap(t => { const id = templateId(t.id); return id ? [{ ...t, id }] : []; });
      if (!hasWorkspace) importTemplates(s, imported);
      else for (const t of imported) { s.connections[t.id] ??= t.connected; s.processWarnings[t.id] ??= t.warned; }
    }
  }
}
