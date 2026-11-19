import type { HrmState, FieldDefinition } from '../../../../lib/hrm/model.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { leadActivityTime, activityDateKey } from '../../../../lib/hrm/activity.ts';
import { baseTypes, fields as library } from '../../kartochka-kandidata/biblioteka-poley/data.ts';
import { owners, labels, sources, type Lead } from './data.ts';
import { projectLead, projectEmployment } from '../../../../lib/hrm/selectors.ts';
import { getEmploymentValue, employmentFields, EMPLOYMENT_PROCESS } from './employment.ts';
import type { Condition } from './conditions.ts';
import { comparisonValuePresent, conditionError as comparisonError, filterOperators, filterValueOptions as comparisonValueOptions, matchesFieldComparison, type ComparisonField, type FilterType } from '../../../../lib/hrm/field-comparison.ts';

export { filterInputKind, filterOperators, retainedOptions } from '../../../../lib/hrm/field-comparison.ts';
export type { FilterInputKind, FilterType } from '../../../../lib/hrm/field-comparison.ts';

export type FilterField = ComparisonField & { id: string; label: string; read: (lead: Lead) => unknown };

const common = ['name', 'id', 'stage', 'owner', 'phone', 'email', 'telegram', 'max', 'source', 'city', 'region', 'tags', 'directions', 'created', 'lastActivity', 'birthDate', 'gender', 'comment', 'candidateType', 'hrTag', 'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm'];
export function filterFields(state: HrmState, funnelId: string): FilterField[] {
  const funnel = state.funnels.find(f => f.id === funnelId);
  if (!funnel) return [];
  const rows = Object.values(state.leads).filter(l => l.funnelId === funnelId);
  const definitions = new Map<string, FieldDefinition>();
  for (const key of funnel.title === EMPLOYMENT_PROCESS ? employmentFields.map(f => f.key) : common) {
    const definition = state.definitions[idForKey(key)];
    const employment = employmentFields.find(f => f.key === key);
    definitions.set(idForKey(key), definition ?? { id: idForKey(key), key, label: labels[key as keyof typeof labels] ?? employment?.label ?? key, type: employment?.type ?? 'text', scope: 'lead', source: 'system', section: '' });
  }
  for (const binding of funnel.bindings) if (binding.enabled && state.definitions[binding.fieldId]) definitions.set(binding.fieldId, state.definitions[binding.fieldId]);
  return [...definitions.values()].filter(d => !d.retired && (!funnel.bindings.some(b => b.fieldId === d.id) || funnel.bindings.some(b => b.fieldId === d.id && b.enabled))).map(d => {
    const system = (funnel.title === EMPLOYMENT_PROCESS ? employmentFields.map(f => f.key) : common).includes(d.key);
    const id = system ? d.key : d.id;
    const read = (lead: Lead): unknown => {
      const record = state.leads[lead.id];
      if (!record || record.funnelId !== funnelId) return undefined;
      if (d.key === 'lastActivity') { const time = leadActivityTime(state, lead.id); return time === null ? undefined : activityDateKey(time); }
      if (d.key === 'stage') return record.archived ? 'Архив' : funnel.stages.find(s => s.id === record.stageId)?.title;
      if (d.key === 'owner' || d.key === 'id' || d.key === 'created') return record[d.key];
      if (d.key === 'excluded') return record.archived;
      const employmentField = funnel.title === EMPLOYMENT_PROCESS ? employmentFields.find(item => item.key === d.key) : undefined;
      if (employmentField) {
        const value = getEmploymentValue(projectLead(state, record), projectEmployment(state, record), d.key);
        if ((employmentField.type === 'file' || employmentField.type === 'repeat') && typeof value === 'boolean') return value ? { name: 'есть' } : undefined;
        return value;
      }
      const values = d.scope === 'candidate' ? record.snapshot?.candidateValues ?? state.candidates[record.candidateId]?.values : record.values;
      return values?.[d.id]?.value;
    };
    const raw = rows.map(row => read({ id: row.id } as Lead));
    const source = library.find(f => f.id === d.id)?.type ?? '';
    let type: FilterType = d.type;
    if (baseTypes(source).length > 1) type = 'presence';
    else if (source === 'пользователь' || d.key === 'owner') type = 'employee';
    else if (source === 'почта' || d.key === 'email') type = 'email';
    else if (source === 'телефон' || /phone/i.test(d.key)) type = 'masked';
    if (d.key === 'tags' || d.key === 'directions' || (d.multiple && ['enum', 'choice'].includes(type))
      || (d.multiple === undefined && raw.some(Array.isArray) && !['repeat', 'file', 'presence'].includes(type))) type = 'multi';
    if (d.key === 'id') type = 'number';
    if (d.key === 'source' || d.key === 'stage') type = 'enum';
    const options = d.key === 'stage' ? [...funnel.stages.map(s => s.title), 'Архив'] : d.key === 'source' ? [...sources]
      : [...(d.options ?? employmentFields.find(f => f.key === d.key)?.options ?? [])];
    // Для старых полей без справочника сохраняем ранее доступные варианты.
    if ((d.options === undefined && !options.length) || type === 'employee') options.push(...raw.flatMap(v => Array.isArray(v) ? v : [v]).filter(v => comparisonValuePresent(v) && ['string', 'number'].includes(typeof v)).map(String));
    if (type === 'employee') options.push(...owners, 'Я', 'Не назначен');
    const listed = ['file', 'repeat', 'presence'].includes(type) ? [] : [...new Set(options)];
    const employmentLabel = employmentFields.find(item => item.key === d.key)?.label;
    const label = funnel.title === EMPLOYMENT_PROCESS ? employmentLabel ?? d.label : d.key in labels ? labels[d.key as keyof typeof labels] : d.label;
    return { id, key: d.key, label, type, mask: d.mask ?? (type === 'masked' && /phone/i.test(d.key) ? '+7 XXX XXX-XX-XX' : undefined), options: listed, read };
  });
}
export function findFilterField(fields: FilterField[], id: string) { return fields.find(f => f.id === id || f.key === id); }
export function createFilterCondition(field: FilterField): Condition {
  return { field: field.id, op: filterOperators(field)[0][0], value: '', values: [], from: '', to: '' };
}

export function conditionError(condition: Condition, field?: FilterField) {
  return comparisonError(condition, field);
}

export function filterValueOptions(field: FilterField, condition: Condition) {
  return comparisonValueOptions(field, condition);
}

export function matchFilterCondition(lead: Lead, condition: Condition, fields: FilterField[]): boolean {
  const field = findFilterField(fields, condition.field);
  return !!field && matchesFieldComparison(field.read(lead), condition, field, owners[0]);
}
