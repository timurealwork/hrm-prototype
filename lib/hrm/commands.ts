import { isEmploymentFunnel } from './funnel-kind.ts';
import { makeEmployment } from '../../app/proto/lidy/crud-lidov/employment.ts';
import type { Lead } from '../../app/proto/lidy/crud-lidov/data.ts';
import type { HrmState, LeadRecord, FieldValue } from './model.ts';
import { idForKey } from './field-registry.ts';
import { visibleFields } from './selectors.ts';
import { processFields, validateDefinition, validateFieldValue } from './custom-fields.ts';
import { candidateTemplateGroups, funnelFieldBindings } from './compat.ts';
import { fieldRequirementStart } from './field-requirements.ts';
import { stageRouteError } from './stage-transitions.ts';
export function assertInvariants(state: HrmState) {
  const active = new Set<number>();
  for (const lead of Object.values(state.leads)) { if (!state.candidates[lead.candidateId]) throw new Error('Кандидат лида не найден.'); if (lead.active) { if (lead.archived || lead.technical || active.has(lead.candidateId) || state.candidates[lead.candidateId].mergedInto) throw new Error('У кандидата может быть только один активный лид.'); active.add(lead.candidateId); } }
}
export const isFilled = (value: unknown) => typeof value === 'string' ? !!value.trim() : Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null;
export function transitionError(state: HrmState, lead: LeadRecord, nextStageId: string) {
  const funnel = state.funnels.find(f => f.id === lead.funnelId);
  if (!funnel) return 'Воронка не найдена.';
  const routeError = stageRouteError(funnel, lead.stageId, nextStageId);
  if (routeError) return routeError;
  const from = funnel.stages.find(stage => stage.id === lead.stageId);
  const to = funnel.stages.find(stage => stage.id === nextStageId)!;
  if (to.order <= (from?.order ?? 0)) return null;
  const missing = visibleFields(state, lead).filter(f => f.required && !isFilled(f.value));
  return missing.length ? 'Заполните обязательные поля: ' + missing.map(f => f.definition.label).join(', ') : null;
}
export function snapshotLead(state: HrmState, lead: LeadRecord) {
  const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
  return structuredClone({
    candidateValues: state.candidates[lead.candidateId].values, definitions: Object.values(state.definitions),
    bindings: funnelFieldBindings(state, funnel).map(binding => ({
      ...binding, fromStageId: '', requiredFromStageId: fieldRequirementStart(binding),
    })),
    groups: candidateTemplateGroups(state, funnel),
    stageOrder: Object.fromEntries(funnel.stages.map(stage => [stage.id, stage.order])),
  });
}
export function setField(state: HrmState, leadId: number, fieldId: string, value: unknown, fromAutomation = false) {
  const lead = state.leads[leadId]; const def = state.definitions[fieldId];
  if (!lead || !def || !lead.active || lead.technical || def.retired) throw new Error('Поле доступно только для просмотра.');
  const field = visibleFields(state, lead, true).find(item => item.definition.id === fieldId);
  const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
  const catalogOnly = fromAutomation && !funnelFieldBindings(state, funnel).some(binding => binding.fieldId === fieldId)
    && processFields(state, lead.funnelId).some(item => item.definition?.id === fieldId);
  if (field ? field.readOnly : !catalogOnly) throw new Error('Поле недоступно на этом этапе.');
  const legacyFile = def.source !== 'custom' && !def.id.startsWith('demo:') && def.type === 'file'
    && value && typeof value === 'object' && 'name' in value && typeof value.name === 'string' && value.name.trim();
  const error = legacyFile ? '' : validateFieldValue(def, value, field?.required ?? false);
  if (error) throw new Error(error);
  const owner = def.scope === 'candidate' ? state.candidates[lead.candidateId] : lead; const before = owner.values[fieldId]?.value;
  if (JSON.stringify(before) === JSON.stringify(value)) return;
  if (owner.values[fieldId]?.confirmed) throw new Error('Подтверждённый контакт сохраняется. Выбор другого значения доступен при объединении.');
  replaceValue(owner, fieldId, { value, origin: 'Изменено HR' });
  state.events.unshift({ id: crypto.randomUUID(), personId: lead.candidateId, ...(def.scope === 'lead' ? { attemptId: 'participation-' + lead.id, process: funnel.title } : {}), type: 'fields', categories: ['fields'], date: new Date().toISOString(), author: fromAutomation ? 'Автоматизация' : 'Анна Смирнова', title: 'Изменены данные', changes: [{ field: def.label, before: String(before ?? ''), after: String(value ?? '') }] });
}
export function importProjection(state: HrmState, after: Record<string, unknown>, stageChange?: { id: string; restore?: boolean; rejectionReason?: string }) {
  let record = state.leads[Number(after.id)];
  if (!record) {
    const f = state.funnels.find(f => f.title === after.process); if (!f) throw new Error('Воронка не найдена.');
    if (!f.startStageId) throw new Error('Добавьте этап в воронку перед созданием лида.');
    const id = Number(after.id); state.nextId = Math.max(state.nextId, id + 1); state.candidates[id] = { id, values: {} };
    record = { id, candidateId: id, funnelId: f.id, stageId: f.startStageId, owner: String(after.owner ?? ''), created: String(after.created ?? new Date().toISOString()), active: true, archived: false, technical: false, previous: '', reason: '', values: {} }; state.leads[id] = record;
    if (isEmploymentFunnel(f)) for (const [key, value] of Object.entries(makeEmployment(after as unknown as Lead))) if (key !== 'stage') record.values[idForKey(key)] = { value };
  }
  const f = state.funnels.find(f => f.id === record.funnelId)!;
  const oldStage = f.stages.find(s => s.id === record.stageId)?.title;
  if (record.closureReason === 'transferred') throw new Error('Переведённое участие доступно только для просмотра. Для нового захода используйте перенос из активного процесса.');
  if (record.technical) throw new Error('Архивная карточка объединения доступна только для просмотра.');
  const titleChanged = after.archived !== true && typeof after.stage === 'string' && after.stage && after.stage !== oldStage;
  const target = stageChange ? f.stages.find(stage => stage.id === stageChange.id) :
    titleChanged ? f.stages.find(stage => stage.title === after.stage) : undefined;
  const restoring = record.archived && after.archived === false;
  const rejectionReason = stageChange?.rejectionReason?.trim();
  if (stageChange || titleChanged) {
    if (!target || target.archiveStage) throw new Error('Выберите допустимый этап.');
    if (target.rejectionStage && target.id !== record.stageId && (!rejectionReason || rejectionReason.length > 512)) {
      throw new Error('Укажите причину отказа до 512 символов.');
    }
    if (record.archived && !restoring) throw new Error('Сначала восстановите лида из архива.');
    if (!(restoring && stageChange?.restore)) {
      const error = transitionError(state, restoring ? { ...record, snapshot: undefined } : record, target.id);
      if (error) throw new Error(error);
    }
  }
  if (!record.active && after.archived === false) { if (Object.values(state.leads).some(l => l.candidateId === record.candidateId && l.active)) throw new Error('У кандидата уже есть активный лид. Используйте передачу.'); if (record.technical) throw new Error('Архивная карточка объединения доступна только для просмотра.'); delete record.snapshot; }
  if (after.archived === true && record.active) record.snapshot = snapshotLead(state, record);
  if (target && target.id !== record.stageId) {
    if (target.rejectionStage) record.rejectionReason = rejectionReason;
    record.stageId = target.id;
  }
  for (const key of ['owner', 'previous', 'reason', 'created', 'lastActivity'] as const) if (key in after) Object.assign(record, { [key]: after[key] });
  if ('archived' in after) { record.archived = !!after.archived; record.active = !record.archived; }
  if ('technical' in after) record.technical = !!after.technical;
  for (const [key, value] of Object.entries(after)) {
    if (['id', 'candidateId', 'process', 'stage', 'owner', 'created', 'lastActivity', 'archived', 'technical', 'previous', 'reason', 'dynamicFields', 'dynamicValues', 'confirmedFields', 'archiveFields'].includes(key)) continue;
    const id = idForKey(key), def = state.definitions[id]; if (!def) continue;
    const owner = def.scope === 'candidate' ? state.candidates[record.candidateId] : record;
    if (JSON.stringify(owner.values[id]?.value) !== JSON.stringify(value)) { if (owner.values[id]?.confirmed) throw new Error('Подтверждённый контакт сохраняется. Выбор другого значения доступен при объединении.'); replaceValue(owner, id, { value, origin: 'Изменено HR' }); }
  }
}
export function importEmployment(state: HrmState, id: number, employment: Record<string, unknown>) {
  const record = state.leads[id]; if (!record || !isEmploymentFunnel(state.funnels.find(f => f.id === record.funnelId))) return;
  if (record.closureReason === 'transferred') throw new Error('Переведённое участие доступно только для просмотра.');
  const funnel = state.funnels.find(f => f.id === record.funnelId)!;
  const stage = funnel.stages.find(item => item.title === employment.stage);
  if (stage && stage.id !== record.stageId) {
    const error = transitionError(state, record, stage.id);
    if (error) throw new Error(error);
  }
  for (const [key, value] of Object.entries(employment)) { if (['stage', 'excluded'].includes(key)) continue; const fieldId = idForKey(key); if (JSON.stringify(record.values[fieldId]?.value) !== JSON.stringify(value)) replaceValue(record, fieldId, { value }); }
  if (stage) record.stageId = stage.id;
  record.archived = !!employment.excluded; record.active = !record.archived;
}
export function addEvent(state: HrmState, event: HrmState['events'][number], leadId?: number) { const l = state.leads[leadId ?? event.personId]; state.events.unshift({ ...event, personId: l?.candidateId ?? event.personId }); }
export function configureField(state: HrmState, funnelId: string, fieldId: string, fromStageId: string, required: boolean, enabled = true) {
  const f = state.funnels.find(f => f.id === funnelId); const def = state.definitions[fieldId];
  if (!f || !def || !f.stages.some(s => s.id === fromStageId)) throw new Error('Настройки поля не найдены.');
  if (def.retired) throw new Error('Поле больше не поступает из 1С.');
  f.bindings = f.bindings.filter(b => b.fieldId !== fieldId); f.bindings.push({ fieldId, fromStageId, required, enabled });
}
export function replaceValue(owner: { values: Record<string, FieldValue> }, id: string, value: FieldValue) {
  const old = owner.values[id]; const previous = old?.previous ?? [];
  owner.values[id] = { ...structuredClone(value), ...(old?.value !== undefined ? { previous: [...previous, { value: structuredClone(old.value), confirmed: old.confirmed, origin: old.origin, date: new Date().toISOString() }] } : previous.length ? { previous } : {}) };
}
export function updateDefinition(state: HrmState, id: string, patch: Partial<HrmState['definitions'][string]>) {
  const current = state.definitions[id]; if (!current) throw new Error('Поле не найдено.');
  if (patch.id && patch.id !== id) throw new Error('Идентификатор поля менять нельзя.');
  const hasValues = [...Object.values(state.candidates), ...Object.values(state.leads)].some(owner => owner.values[id] !== undefined);
  if (hasValues && (current.source !== 'custom' && patch.type && patch.type !== current.type || patch.scope && patch.scope !== current.scope)) throw new Error('У поля есть значения. Для изменения типа или принадлежности нужна отдельная миграция.');
  const next = { ...current, ...patch, id };
  if (next.source === 'custom') {
    validateDefinition(next);
    const defaultError = validateFieldValue(next, next.defaultValue, false); if (defaultError) throw new Error('Значение по умолчанию: ' + defaultError);
    for (const owner of [...Object.values(state.candidates), ...Object.values(state.leads)]) if (owner.values[id]) { const error = validateFieldValue(next, owner.values[id].value, false); if (error) throw new Error('Изменение несовместимо с сохранёнными значениями: ' + error); }
  }
  state.definitions[id] = next;
  if (patch.required !== undefined && patch.required !== current.required) {
    for (const funnel of state.funnels) for (const binding of funnel.bindings) {
      if (binding.fieldId === id) {
        binding.required = patch.required;
        if (!patch.required) delete binding.requiredFromStageId;
      }
    }
  }
}
