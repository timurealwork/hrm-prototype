import type { HrmState, FieldDefinition } from '../../../../lib/hrm/model.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { leadActivityTime, activityDateKey } from '../../../../lib/hrm/activity.ts';
import { baseTypes, fields as library } from '../../kartochka-kandidata/biblioteka-poley/data.ts';
import { owners, labels, sources, type Lead } from './data.ts';
import { projectLead, projectEmployment } from '../../../../lib/hrm/selectors.ts';
import { getEmploymentValue, employmentFields, EMPLOYMENT_PROCESS } from './employment.ts';
import type { Condition, ConditionOperator } from './conditions.ts';
import { filterMinute, validFilterDate } from './filter-temporal.ts';

export type FilterType = FieldDefinition['type'] | 'multi' | 'employee' | 'email' | 'presence';
export type FilterField = { id: string; key: string; label: string; type: FilterType; options: string[]; mask?: string; read: (lead: Lead) => unknown };
const common = ['name', 'id', 'stage', 'owner', 'phone', 'email', 'telegram', 'max', 'source', 'city', 'region', 'tags', 'directions', 'created', 'lastActivity', 'birthDate', 'gender', 'comment', 'candidateType', 'hrTag', 'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm'];
const present = (v: unknown): boolean => v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '') && (!Array.isArray(v) || v.some(present));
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
    if ((d.options === undefined && !options.length) || type === 'employee') options.push(...raw.flatMap(v => Array.isArray(v) ? v : [v]).filter(v => present(v) && ['string', 'number'].includes(typeof v)).map(String));
    if (type === 'employee') options.push(...owners, 'Я', 'Не назначен');
    const listed = ['file', 'repeat', 'presence'].includes(type) ? [] : [...new Set(options)];
    const employmentLabel = employmentFields.find(item => item.key === d.key)?.label;
    const label = funnel.title === EMPLOYMENT_PROCESS ? employmentLabel ?? d.label : d.key in labels ? labels[d.key as keyof typeof labels] : d.label;
    return { id, key: d.key, label, type, mask: d.mask ?? (type === 'masked' && /phone/i.test(d.key) ? '+7 XXX XXX-XX-XX' : undefined), options: listed, read };
  });
}
export function findFilterField(fields: FilterField[], id: string) { return fields.find(f => f.id === id || f.key === id); }
export function retainedOptions(options: readonly string[], selected: readonly string[]): string[] { return [...new Set([...options, ...selected.filter(value => value.trim())])]; }
export function filterOperators(field?: FilterField): [ConditionOperator, string][] {
  const presence: [ConditionOperator, string][] = [['filled', 'Заполнено'], ['empty', 'Не заполнено']];
  const equals: [ConditionOperator, string][] = [['equal', 'Равно'], ['not', 'Не равно']];
  const sets: [ConditionOperator, string][] = [['in', 'Один из'], ['notin', 'Не входит в']];
  switch (field?.type) {
    case 'file': case 'repeat': case 'presence': return presence;
    case 'multi': return [['in', 'Хотя бы одно'], ['notin', 'Ни одного'], ...presence];
    case 'employee': case 'enum': case 'choice': return [...equals, ...sets, ...presence];
    case 'boolean': case 'masked': return [...equals, ...presence];
    case 'number': case 'date': case 'time': case 'datetime': return [...equals,
      ['greater', field.type === 'number' ? 'Больше' : 'После'],
      ['less', field.type === 'number' ? 'Меньше' : 'До'], ['between', 'Диапазон'], ...presence];
    default: return [['contains', 'Содержит'], ['notcontains', 'Не содержит'], ...equals, ...presence];
  }
}
export function createFilterCondition(field: FilterField): Condition { return { field: field.id, op: filterOperators(field)[0][0], value: '', values: [], from: '', to: '' }; }
export type FilterInputKind = 'none' | 'select' | 'multi' | 'date' | 'time' | 'datetime' | 'number' | 'text';
export function filterInputKind(field: FilterField, operator: ConditionOperator): FilterInputKind {
  if (operator === 'filled' || operator === 'empty') return 'none';
  if (operator === 'in' || operator === 'notin') return 'multi';
  if (['boolean', 'enum', 'choice', 'employee'].includes(field.type)) return 'select';
  if (field.type === 'date' || field.type === 'time' || field.type === 'datetime' || field.type === 'number') return field.type;
  return 'text';
}
export function filterValueOptions(field: FilterField, condition: Condition): string[] {
  if (field.type === 'boolean') return ['true', 'false'];
  return retainedOptions(field.options, condition.op === 'in' || condition.op === 'notin'
    ? condition.values ?? [] : [condition.value ?? '']);
}

function validFilterValue(field: FilterField, value: string, operator: ConditionOperator): boolean {
  switch (field.type) {
    case 'date': return validFilterDate(value);
    case 'time': case 'datetime': return filterMinute(field.type, value) !== undefined;
    case 'number': return value.trim() !== '' && Number.isFinite(Number(value));
    case 'boolean': return ['true', 'false', 'Да', 'Нет'].includes(value);
    case 'email': return operator === 'contains' || operator === 'notcontains'
      ? !!value.trim() : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    case 'masked': return !!value.replace(/\D/g, '') && (!field.mask || value.replace(/\D/g, '').length === field.mask.replace(/[^X0-9]/g, '').length);
    default: return !!value.trim();
  }
}
function comparableValue(field: FilterField, value: string): number | string {
  if (field.type === 'number') return Number(value);
  if (field.type === 'time' || field.type === 'datetime') return filterMinute(field.type, value) ?? NaN;
  return value;
}
export function conditionError(c: Condition, field?: FilterField): string | undefined {
  if (!field) return 'Поле больше недоступно. Выберите другое поле.';
  if (!filterOperators(field).some(([op]) => op === c.op)) return 'Выберите подходящее сравнение.';
  if (['filled', 'empty'].includes(c.op)) return;
  const kind = filterInputKind(field, c.op);
  if ((kind === 'select' || kind === 'multi') && !filterValueOptions(field, c).length) return 'Нет доступных вариантов';
  if (['in', 'notin'].includes(c.op)) return c.values?.some(value => value.trim()) ? undefined : 'Выберите хотя бы одно значение.';
  const valid = (value: string) => validFilterValue(field, value, c.op);
  if (c.op === 'between') {
    if (!valid(c.from ?? '') || !valid(c.to ?? '')) return 'Укажите обе корректные границы диапазона.';
    if (comparableValue(field, c.from!) > comparableValue(field, c.to!)) return 'Начало диапазона должно быть не больше конца.';
  } else if (!valid(c.value ?? '')) return field.type === 'masked' ? 'Введите полное значение по формату.' : 'Укажите корректное значение.';
}
export function matchFilterCondition(lead: Lead, c: Condition, fields: FilterField[]): boolean {
  const field = findFilterField(fields, c.field);
  if (!field || conditionError(c, field)) return false;
  const raw = field.read(lead);
  if (c.op === 'filled') return present(raw);
  if (c.op === 'empty') return !present(raw);
  const normalize = (v: unknown): string => {
    if (field.type === 'time' || field.type === 'datetime') {
      const minute = filterMinute(field.type, String(v ?? '').trim());
      return minute === undefined ? '' : String(minute);
    }
    let text = String(v ?? '').trim().toLocaleLowerCase();
    if (field.type === 'employee') text = text === 'я' ? owners[0].toLocaleLowerCase() : text === 'не назначен' ? '' : text;
    if (field.type === 'boolean') text = text === 'да' ? 'true' : text === 'нет' ? 'false' : text;
    if (field.type === 'date') return text.slice(0, 10);
    if (field.type === 'number') return present(v) ? String(Number(text)) : '';
    if (field.type === 'masked') { text = text.replace(/\D/g, ''); if ((/phone/i.test(field.key) || field.mask?.startsWith('+7')) && text.length === 11 && text.startsWith('8')) text = '7' + text.slice(1); }
    return text;
  };
  const candidates = (Array.isArray(raw) ? raw : [raw]).map(normalize);
  const target = normalize(c.value);
  if (c.op === 'in' || c.op === 'notin') { const included = c.values!.some(v => candidates.includes(normalize(v))); return c.op === 'in' ? included : !included; }
  if (c.op === 'equal' || c.op === 'not') { const same = candidates.includes(target); return c.op === 'equal' ? same : !same; }
  if (c.op === 'contains' || c.op === 'notcontains') { const same = candidates.some(v => v.includes(target)); return c.op === 'contains' ? same : !same; }
  if (!present(raw)) return false;
  const value = normalize(raw);
  if (field.type === 'date' && !validFilterDate(value)) return false;
  if (field.type === 'number' && !Number.isFinite(Number(value))) return false;
  if ((field.type === 'time' || field.type === 'datetime') && !value) return false;
  const comparable = (v: string) => ['number', 'time', 'datetime'].includes(field.type) ? Number(v) : v;
  const left = comparable(value);
  if (c.op === 'between') return left >= comparable(normalize(c.from)) && left <= comparable(normalize(c.to));
  return c.op === 'greater' ? left > comparable(target) : left < comparable(target);
}
