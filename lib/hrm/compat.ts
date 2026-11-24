import { definitionForLabel, idForKey } from './field-registry.ts';
import type { CardFieldGroup, FieldBinding, FunnelConfig, HrmState } from './model.ts';
import type { TemplateState } from '../../app/proto/kartochka-kandidata/vybor-protsessov-1s/data.ts';
import type { CardField } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
export function normalizeTemplates(s: HrmState) {
  for (const card of s.templates) for (const tab of card.tabs) for (const group of tab.groups) for (const field of group.fields) {
    field.fieldId ??= field.libraryId ?? definitionForLabel(s.definitions, field.label)?.id ?? 'legacy:' + card.id + ':' + tab.title + ':' + group.title + ':' + field.label;
    if (!s.definitions[field.fieldId]) s.definitions[field.fieldId] = { id: field.fieldId, key: field.fieldId, label: field.label, type: 'text', scope: 'lead', source: '1c', section: group.title };
    if (field.removed) for (const f of s.funnels.filter(f => f.templateId === card.id)) for (const b of f.bindings.filter(b => b.fieldId === field.fieldId)) b.enabled = false;
  }
  for (const funnel of s.funnels) {
    const card = s.templates.find(c => c.id === funnel.templateId); if (!card) continue;
    const detached = new Set((card.detached ?? []).map(d => d.field.fieldId ?? d.field.libraryId));
    for (const binding of funnel.bindings) if (detached.has(binding.fieldId)) binding.enabled = false;
  }
}
export function addTemplateFields(s: HrmState, templateId: string, items: { id: string; view?: string }[]) {
  const card = s.templates.find(c => c.id === templateId); if (!card) throw new Error('Шаблон не найден.');
  let tab = card.tabs[0]; if (!tab) { tab = { title: 'Основное', groups: [] }; card.tabs.push(tab); }
  let group = tab.groups[0]; if (!group) { group = { title: 'Основное', fields: [] }; tab.groups.push(group); }
  for (const item of items) {
    const def = s.definitions[item.id]; if (!def) continue;
    const existing = card.tabs.flatMap(t => t.groups.flatMap(g => g.fields)).find(f => (f.fieldId ?? f.libraryId) === item.id);
    if (existing) existing.removed = false; else group.fields.push({ fieldId: item.id, libraryId: item.id, label: def.label, visible: true, required: false });
    if (item.view) s.views[item.id] = item.view;
  } card.version++;
}
export function projectTemplates(s: HrmState): TemplateState[] { return s.templates.map(c => ({ id: c.id, title: c.title, active: c.active, fields: c.tabs.flatMap(t => t.groups.flatMap(g => g.fields.filter(f => !f.removed).map(f => ({ label: f.label, place: t.title + ' › ' + g.title })))), connected: s.connections[c.id] ?? [], warned: s.processWarnings[c.id] ?? {} })); }
export function importTemplates(s: HrmState, templates: TemplateState[]) {
  for (const template of templates) {
    const card = s.templates.find(c => c.id === template.id); if (!card) continue;
    s.connections[template.id] = template.connected; s.processWarnings[template.id] = template.warned;
    const fields = card.tabs.flatMap(t => t.groups.flatMap(g => g.fields));
    for (const field of fields) field.removed = !template.fields.some(f => f.label === field.label);
    for (const entry of template.fields) { if (fields.some(f => f.label === entry.label)) continue; const d = definitionForLabel(s.definitions, entry.label); if (d) addTemplateFields(s, card.id, [{ id: d.id }]); }
  } normalizeTemplates(s);
}
export const templateFieldId = (s: HrmState, f: CardField) => f.fieldId ?? f.libraryId ?? definitionForLabel(s.definitions, f.label)?.id ?? idForKey(f.label);

export function candidateTemplateGroups(state: HrmState, funnel: FunnelConfig): CardFieldGroup[] {
  const template = state.templates.find(card => card.id === funnel.templateId);
  const seen = new Set<string>();
  return (template?.tabs ?? []).flatMap(tab => tab.groups.flatMap(group => {
    const fieldIds = group.fields.flatMap(field => {
      const id = templateFieldId(state, field);
      if (field.removed || seen.has(id) || !state.definitions[id] || state.definitions[id].retired) return [];
      seen.add(id);
      return [id];
    });
    return fieldIds.length ? [{ title: group.title, fieldIds }] : [];
  }));
}

export function funnelFieldBindings(state: HrmState, funnel: FunnelConfig, includeTemplate = true): FieldBinding[] {
  const bindings = [...funnel.bindings];
  const explicit = new Set(bindings.map(binding => binding.fieldId));
  if (includeTemplate) for (const { fieldIds } of candidateTemplateGroups(state, funnel)) {
    for (const fieldId of fieldIds) if (!explicit.has(fieldId)) {
      bindings.push({ fieldId, fromStageId: '', required: false, enabled: true });
      explicit.add(fieldId);
    }
  }
  for (const def of Object.values(state.definitions)) {
    if (def.source === 'custom' && def.scope === 'candidate' && !def.retired && !explicit.has(def.id)) {
      bindings.push({ fieldId: def.id, fromStageId: funnel.startStageId, required: !!def.required, enabled: true });
    }
  }
  return bindings;
}

export function funnelConfiguredFields(state: HrmState, funnel: FunnelConfig) {
  return funnelFieldBindings(state, funnel).flatMap(binding => {
    const definition = state.definitions[binding.fieldId];
    return binding.enabled && definition && !definition.retired ? [{ binding, definition }] : [];
  });
}
