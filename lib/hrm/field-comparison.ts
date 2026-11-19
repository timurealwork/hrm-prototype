import type { FieldType } from './model.ts';
import { filterMinute, validFilterDate } from '../../app/proto/lidy/crud-lidov/filter-temporal.ts';

export type ConditionOperator = 'filled' | 'empty' | 'in' | 'notin' | 'contains' | 'notcontains' | 'equal' | 'not' | 'greater' | 'less' | 'between';
export type FieldComparison = { op: ConditionOperator; value?: string; values?: string[]; from?: string; to?: string };
export type FilterType = FieldType | 'multi' | 'presence';
export type ComparisonField = { key: string; type: FilterType; options: string[]; mask?: string; fixedOptions?: boolean };
export type FieldComparisonOption = { value: ConditionOperator; label: string };

export const comparisonValuePresent = (v: unknown): boolean => v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '') && (!Array.isArray(v) || v.some(comparisonValuePresent));
export function retainedOptions(options: readonly string[], selected: readonly string[]): string[] { return [...new Set([...options, ...selected.filter(value => value.trim())])]; }
export function filterOperators(field?: ComparisonField): [ConditionOperator, string][] {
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
export function comparisonOperatorOptions(field?: ComparisonField): FieldComparisonOption[] {
  return filterOperators(field).map(([value, label]) => ({ value, label: label === 'Один из' ? 'Несколько' : label }));
}
export type FilterInputKind = 'none' | 'select' | 'multi' | 'date' | 'time' | 'datetime' | 'number' | 'text';
export function filterInputKind(field: ComparisonField, operator: ConditionOperator): FilterInputKind {
  if (operator === 'filled' || operator === 'empty') return 'none';
  if (operator === 'in' || operator === 'notin') return 'multi';
  if (['boolean', 'enum', 'choice', 'employee'].includes(field.type)) return 'select';
  if (field.type === 'date' || field.type === 'time' || field.type === 'datetime' || field.type === 'number') return field.type;
  return 'text';
}
export function filterValueOptions(field: ComparisonField, condition: FieldComparison): string[] {
  if (field.type === 'boolean') return ['true', 'false'];
  return retainedOptions(field.options, condition.op === 'in' || condition.op === 'notin'
    ? condition.values ?? [] : [condition.value ?? '']);
}

function validFilterValue(field: ComparisonField, value: string, operator: ConditionOperator): boolean {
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
function comparableValue(field: ComparisonField, value: string): number | string {
  if (field.type === 'number') return Number(value);
  if (field.type === 'time' || field.type === 'datetime') return filterMinute(field.type, value) ?? NaN;
  return value;
}
export function conditionError(c: FieldComparison, field?: ComparisonField): string | undefined {
  if (!field) return 'Поле больше недоступно. Выберите другое поле.';
  if (!filterOperators(field).some(([op]) => op === c.op)) return 'Выберите подходящее сравнение.';
  if (['filled', 'empty'].includes(c.op)) return;
  const kind = filterInputKind(field, c.op);
  if ((kind === 'select' || kind === 'multi') && !filterValueOptions(field, c).length) return 'Нет доступных вариантов';
  if (field.fixedOptions && (kind === 'select' || kind === 'multi')) {
    const selected = kind === 'multi' ? c.values ?? [] : c.value ? [c.value] : [];
    if (selected.some(value => !field.options.includes(value))) return 'Выберите существующие варианты списка.';
  }
  if (['in', 'notin'].includes(c.op)) return c.values?.some(value => value.trim()) ? undefined : 'Выберите хотя бы одно значение.';
  const valid = (value: string) => validFilterValue(field, value, c.op);
  if (c.op === 'between') {
    if (!valid(c.from ?? '') || !valid(c.to ?? '')) return 'Укажите обе корректные границы диапазона.';
    if (comparableValue(field, c.from!) > comparableValue(field, c.to!)) return 'Начало диапазона должно быть не больше конца.';
  } else if (!valid(c.value ?? '')) return field.type === 'masked' ? 'Введите полное значение по формату.' : 'Укажите корректное значение.';
}
export function matchesFieldComparison(raw: unknown, c: FieldComparison, field: ComparisonField, currentEmployee?: string): boolean {
  if (conditionError(c, field)) return false;
  if (c.op === 'filled') return comparisonValuePresent(raw);
  if (c.op === 'empty') return !comparisonValuePresent(raw);
  const normalize = (v: unknown): string => {
    if (field.type === 'time' || field.type === 'datetime') {
      const minute = filterMinute(field.type, String(v ?? '').trim());
      return minute === undefined ? '' : String(minute);
    }
    let text = String(v ?? '').trim().toLocaleLowerCase();
    if (field.type === 'employee') text = text === 'я' && currentEmployee ? currentEmployee.toLocaleLowerCase() : text === 'не назначен' ? '' : text;
    if (field.type === 'boolean') text = text === 'да' ? 'true' : text === 'нет' ? 'false' : text;
    if (field.type === 'date') return text.slice(0, 10);
    if (field.type === 'number') return comparisonValuePresent(v) ? String(Number(text)) : '';
    if (field.type === 'masked') { text = text.replace(/\D/g, ''); if ((/phone/i.test(field.key) || field.mask?.startsWith('+7')) && text.length === 11 && text.startsWith('8')) text = '7' + text.slice(1); }
    return text;
  };
  const candidates = (Array.isArray(raw) ? raw : [raw]).map(normalize);
  const target = normalize(c.value);
  if (c.op === 'in' || c.op === 'notin') { const included = c.values!.some(v => candidates.includes(normalize(v))); return c.op === 'in' ? included : !included; }
  if (c.op === 'equal' || c.op === 'not') { const same = candidates.includes(target); return c.op === 'equal' ? same : !same; }
  if (c.op === 'contains' || c.op === 'notcontains') { const same = candidates.some(v => v.includes(target)); return c.op === 'contains' ? same : !same; }
  if (!comparisonValuePresent(raw)) return false;
  const value = normalize(raw);
  if (field.type === 'date' && !validFilterDate(value)) return false;
  if (field.type === 'number' && !Number.isFinite(Number(value))) return false;
  if ((field.type === 'time' || field.type === 'datetime') && !value) return false;
  const comparable = (v: string) => ['number', 'time', 'datetime'].includes(field.type) ? Number(v) : v;
  const left = comparable(value);
  if (c.op === 'between') return left >= comparable(normalize(c.from)) && left <= comparable(normalize(c.to));
  return c.op === 'greater' ? left > comparable(target) : left < comparable(target);
}
