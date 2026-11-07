import type { Lead } from './data';
import { employmentFields, getEmploymentValue, type EmploymentData } from './employment.ts';

export type SourceOperator = 'in' | 'notin' | 'filled' | 'empty';
export type ConditionOperator = SourceOperator | 'contains' | 'notcontains' | 'equal' | 'not' | 'greater' | 'less' | 'between';
export type Condition = { field: string; op: ConditionOperator; value?: string; values?: string[]; from?: string; to?: string };
export type SourceCondition = Condition & { field: 'source'; op: SourceOperator; values: string[] };
type OperatorOption = [string, string];
const presence: OperatorOption[] = [['filled', 'Заполнено'], ['empty', 'Не заполнено']];
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
export function fieldOptions(field: string): readonly string[] { return employmentFields.find(f => f.key === field)?.options ?? []; }
export function operatorsForField(field: string): OperatorOption[] {
  const type = employmentFields.find(f => f.key === field)?.type;
  if (field === 'source') return [['in', 'Один из'], ['notin', 'Не входит в'], ...presence];
  if (field === 'tags') return [['in', 'Один из'], ['notin', 'Не входит в'], ...presence];
  if (type === 'enum') return [['equal', 'Равно'], ['not', 'Не равно'], ['in', 'Один из']];
  if (type === 'choice') return [['equal', 'Равно'], ['not', 'Не равно']];
  if (type === 'date') return [['between', 'Диапазон'], ['less', 'До'], ['greater', 'После'], ...presence];
  if (type === 'boolean') return [['equal', 'Да / нет']];
  if (type === 'file' || type === 'repeat') return [['filled', 'Есть'], ['empty', 'Отсутствует']];
  if (type === 'masked') return [['equal', 'Равно'], ['not', 'Не равно'], ...presence];
  if (type === 'number') return [['equal', 'Равно'], ['not', 'Не равно'], ['greater', 'Больше'], ['less', 'Меньше'], ...presence];
  if (type === 'comment') return [['contains', 'Содержит'], ...presence];
  return [['contains', 'Содержит'], ['notcontains', 'Не содержит'], ['equal', 'Равно'], ['not', 'Не равно'], ...presence];
}
export function newCondition(field: string): Condition { return { field, op: operatorsForField(field)[0][0] as ConditionOperator, value: '', values: [], from: '', to: '' }; }
export function withOperator(condition: Condition, operator: string): Condition {
  const next = operator as ConditionOperator;
  if (next === 'filled' || next === 'empty') return { field: condition.field, op: next, value: '', values: [], from: '', to: '' };
  const usesList = (op: ConditionOperator) => op === 'in' || op === 'notin';
  if (next === 'between') return { ...condition, op: next, value: '', values: [], from: condition.op === 'between' ? condition.from : '', to: condition.op === 'between' ? condition.to : '' };
  return { ...condition, op: next, value: !usesList(next) && !usesList(condition.op) && condition.op !== 'between' ? condition.value ?? '' : '', values: usesList(next) && usesList(condition.op) ? condition.values ?? [] : [], from: '', to: '' };
}
export function invalidCondition(condition: Condition): boolean {
  if (condition.op === 'filled' || condition.op === 'empty') return false;
  if (condition.op === 'between') return !validDate(condition.from ?? '') || !validDate(condition.to ?? '') || condition.from! > condition.to!;
  return condition.op === 'in' || condition.op === 'notin' ? !condition.values?.length : !(condition.value ?? '').trim();
}
export function matchesCondition(lead: Lead, condition: Condition, employment?: EmploymentData): boolean {
  let raw: unknown = employment ? getEmploymentValue(lead, employment, condition.field) : lead[condition.field as keyof Lead];
  const field = employmentFields.find(f => f.key === condition.field);
  // file/repeat в getEmploymentValue дают boolean — как в filter-model: false → пусто.
  if ((field?.type === 'file' || field?.type === 'repeat') && typeof raw === 'boolean') raw = raw ? { name: 'есть' } : undefined;
  // boolean-поля: false = «Нет» (заполнено). 0 — тоже значение.
  const present = raw !== undefined && raw !== null
    && (typeof raw !== 'string' || raw.trim() !== '')
    && (!Array.isArray(raw) || raw.length > 0);
  if (condition.op === 'filled') return present;
  if (condition.op === 'empty') return !present;
  if (condition.op === 'between') {
    const date = String(raw ?? '').slice(0, 10);
    return validDate(date) && !invalidCondition(condition) && date >= condition.from! && date <= condition.to!;
  }
  const normalize = (v: unknown): string => { const value = String(v ?? '').trim(); return field?.type === 'masked' ? value.replace(/\D/g, '') : value.toLocaleLowerCase(); };
  const value = normalize(raw);
  const candidates = Array.isArray(raw) ? raw.map(normalize) : [value];
  const normalizeTarget = (v: string) => normalize(condition.field === 'owner' && v === 'Я' ? 'Анна Смирнова' : v === 'Да' ? 'true' : v === 'Нет' ? 'false' : v);
  const target = normalizeTarget(condition.value ?? '');
  if (condition.op === 'in' || condition.op === 'notin') { if (!condition.values?.length) return false; const included = condition.values.some(v => Array.isArray(raw) ? raw.some(item => normalize(item) === normalizeTarget(v)) : value === normalizeTarget(v)); return condition.op === 'in' ? included : !included; }
  if (condition.op === 'equal') return candidates.includes(target);
  if (condition.op === 'not') return !candidates.includes(target);
  if (condition.op === 'greater' || condition.op === 'less') {
    if (!present || !target) return false;
    if (field?.type === 'number' || condition.field === 'id') return condition.op === 'greater' ? Number(value) > Number(target) : Number(value) < Number(target);
    const left = field?.type === 'date' ? value.slice(0, 10) : value, right = field?.type === 'date' ? target.slice(0, 10) : target;
    return condition.op === 'greater' ? left > right : left < right;
  }
  if (condition.op === 'notcontains') return candidates.every(item => !item.includes(target));
  return candidates.some(item => item.includes(target));
}
