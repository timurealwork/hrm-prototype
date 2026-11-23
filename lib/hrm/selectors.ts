import { isEmploymentFunnel } from './funnel-kind.ts';
import type { Lead } from '../../app/proto/lidy/crud-lidov/data.ts';
import { type EmploymentData } from '../../app/proto/lidy/crud-lidov/employment.ts';
import type { HrmState, Candidate, LeadRecord, FieldDefinition } from './model.ts';
import { idForKey } from './field-registry.ts';
import { candidateTemplateGroups, funnelFieldBindings } from './compat.ts';
export const valueOf = (candidate: Candidate | undefined, key: string) => candidate?.values[idForKey(key)]?.value;
export function activeLead(state: HrmState, candidateId: number) { return Object.values(state.leads).find(l => l.candidateId === candidateId && l.active); }
export function candidateRoot(state: HrmState, id: number): number { const seen = new Set<number>(); while (state.candidates[id]?.mergedInto && !seen.has(id)) { seen.add(id); id = state.candidates[id].mergedInto!; } return id; }
export function projectLead(state: HrmState, record: LeadRecord): Lead {
  const candidate = state.candidates[record.candidateId]; const f = state.funnels.find(f => f.id === record.funnelId)!;
  const fields = Object.fromEntries(Object.entries({ ...(record.snapshot?.candidateValues ?? candidate?.values), ...record.values }).map(([id, item]) => [state.definitions[id]?.key ?? id, item.value]));
  const dynamicFields = visibleFields(state, record, true, false).map(f => ({ id: f.definition.id, label: f.definition.label, type: f.definition.type, options: f.definition.options, required: f.required, value: f.value, readOnly: f.readOnly }));
  return { archiveFields: record.archived ? Object.entries(record.values).map(([id, v]) => ({ id, label: (record.snapshot?.definitions.find(d => d.id === id) ?? state.definitions[id])?.label ?? id, value: v.value, previous: v.previous })) : undefined, confirmedFields: Object.entries(candidate?.values ?? {}).filter(([, v]) => v.confirmed).map(([id]) => state.definitions[id]?.key ?? id), dynamicFields, dynamicValues: Object.fromEntries(dynamicFields.map(f => [f.id, f.value])), name: '', phone: '', email: '', telegram: '', source: '', city: '', tags: [], ...fields, id: record.id, candidateId: record.candidateId, process: f.title, stage: record.archived ? 'Архив' : f.stages.find(s => s.id === record.stageId)?.title ?? '', owner: record.owner, created: record.created, archived: record.archived, technical: record.technical, previous: record.previous, reason: record.reason, lastActivity: record.lastActivity } as Lead;
}
export const projectLeads = (s: HrmState) => Object.values(s.leads).map(l => projectLead(s, l));
export function projectEmployment(s: HrmState, record: LeadRecord): EmploymentData | undefined {
  if (!isEmploymentFunnel(s.funnels.find(f => f.id === record.funnelId))) return undefined;
  const values = Object.fromEntries(Object.entries(record.values).map(([id, v]) => [s.definitions[id]?.key ?? id, v.value]));
  const f = s.funnels.find(f => f.id === record.funnelId)!;
  return { ...values, stage: f.stages.find(st => st.id === record.stageId)?.title, excluded: record.archived } as EmploymentData;
}
export const projectEmployments = (s: HrmState) => Object.fromEntries(Object.values(s.leads).filter(l => isEmploymentFunnel(s.funnels.find(f => f.id === l.funnelId))).map(l => [l.id, projectEmployment(s, l)!]));
export function visibleFields(state: HrmState, lead: LeadRecord, includeStored = false, includeTemplate = true): { definition: FieldDefinition; required: boolean; value: unknown; readOnly: boolean }[] {
  const funnel = state.funnels.find(f => f.id === lead.funnelId)!; const definitions = lead.snapshot?.definitions ?? Object.values(state.definitions);
  const bindings = [...(lead.snapshot?.bindings ?? (includeTemplate ? funnelFieldBindings(state, funnel) : funnel.bindings))];
  if (!lead.snapshot) for (const def of definitions) if (def.source === 'custom' && def.scope === 'candidate' && !def.retired && !bindings.some(binding => binding.fieldId === def.id)) bindings.push({ fieldId: def.id, fromStageId: funnel.startStageId, enabled: true, required: !!def.required });
  const stageOrder = lead.snapshot?.stageOrder ?? Object.fromEntries(funnel.stages.map(stage => [stage.id, stage.order]));
  const stage = stageOrder[lead.stageId] ?? 0;
  return bindings.flatMap(binding => {
    const def = definitions.find(d => d.id === binding.fieldId); if (!def) return [];
    const ownerValues = def.scope === 'candidate' ? (lead.snapshot?.candidateValues ?? state.candidates[lead.candidateId].values) : lead.values; const stored = ownerValues[def.id]?.value;
    const available = binding.enabled && (stageOrder[binding.fromStageId] ?? 0) <= stage;
    if (!available && (!includeStored || stored === undefined)) return [];
    return [{ definition: def, required: available && binding.required, value: stored, readOnly: !lead.active || !available || !!def.retired || !!ownerValues[def.id]?.confirmed }];
  });
}

export function candidateCardFields(state: HrmState, lead: LeadRecord) {
  const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
  const groups = lead.snapshot ? lead.snapshot.groups ?? [] : candidateTemplateGroups(state, funnel);
  const fields = new Map(visibleFields(state, lead, true).filter(field => !field.definition.retired).map(field => [field.definition.id, field]));
  const sections = groups.flatMap(group => {
    const items = group.fieldIds.flatMap(id => {
      const field = fields.get(id);
      fields.delete(id);
      return field ? [field] : [];
    });
    return items.length ? [{ title: group.title, fields: items }] : [];
  });
  if (fields.size) sections.push({ title: 'Поля воронки', fields: [...fields.values()] });
  return sections;
}
export function candidateHistory(state: HrmState, candidateId: number) {
  const root = candidateRoot(state, candidateId);
  return state.events.filter(e => candidateRoot(state, e.personId) === root).map(e => ({ ...e, originCandidateId: e.originCandidateId ?? e.personId, personId: candidateId }));
}
export function projectedHistories(state: HrmState) {
  return Object.fromEntries(Object.values(state.leads).map(l => {
    const root = candidateRoot(state, l.candidateId);
    const operations = Object.values(state.operations).filter(op => candidateRoot(state, op.candidateId) === root).sort((a, b) => b.date.localeCompare(a.date)).map(op => ({ id: op.id, personId: l.id, author: op.author, date: op.date, result: { Кандидат: String(op.values[idForKey('name')]?.value ?? ''), ID: String(op.candidateId) }, attempts: [] }));
    return [l.id, { events: candidateHistory(state, l.candidateId).map(e => ({ ...e, personId: l.id })), comments: state.comments.filter(c => candidateRoot(state, c.personId) === root && c.attemptId === 'participation-' + l.id).map(c => ({ ...c, personId: l.id })), merge: operations[0] ? { ...operations[0], results: operations.slice(1) } : undefined }];
  }));
}
