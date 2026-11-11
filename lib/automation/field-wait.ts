import { formatFieldValue, present, validateFieldValue } from '../hrm/custom-fields.ts';
import { operatorsForType, type BlockConfig, type ProcessField } from './model.ts';

// Object key order is irrelevant; only a multi-select is an unordered collection.
function canonical(value: unknown, unordered = false): string {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) {
    const items = value.map(item => canonical(item));
    return `[${(unordered ? items.sort() : items).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}
export function sameFieldValue(left: unknown, right: unknown, field?: ProcessField): boolean {
  const unordered = !!field?.definition?.multiple && ['enum', 'choice'].includes(field.type);
  return canonical(left, unordered) === canonical(right, unordered);
}
export function fieldWaitReady(config: BlockConfig, value: unknown, initialValue?: unknown, field?: ProcessField): boolean {
  switch (config.fieldWaitMode ?? 'filled') {
    case 'filled': return present(value);
    case 'changed': return !sameFieldValue(value, initialValue, field);
    case 'equals': return sameFieldValue(value, config.typedValue, field);
  }
}
export function fieldWaitIssue(config: BlockConfig, field?: ProcessField): string {
  if (!field || field.value === 'stage') return 'поле ожидания удалено или недоступно; выберите обычное поле текущего участия или кандидата.';
  if (config.fieldWaitMode !== undefined && !['filled', 'changed', 'equals'].includes(config.fieldWaitMode)) return 'выберите режим ожидания.';
  if (config.fieldWaitMode !== 'equals') return '';
  if (!operatorsForType(field.type).includes('eq')) return 'для этого типа поля доступны ожидание заполнения и изменения.';
  if (!present(config.typedValue)) return 'укажите значение, которого нужно дождаться.';
  if (field.definition) return validateFieldValue({ ...field.definition, required: true }, config.typedValue, true);
  if (field.type === 'number' && (typeof config.typedValue !== 'number' || !Number.isFinite(config.typedValue))) return 'укажите числовое значение ожидания.';
  if (field.type === 'boolean' && typeof config.typedValue !== 'boolean') return 'выберите Да или Нет.';
  if (!['number', 'boolean'].includes(field.type) && typeof config.typedValue !== 'string') return 'укажите текстовое значение ожидания.';
  return '';
}
export function describeFieldValue(field: ProcessField | undefined, value: unknown): string {
  if (!present(value)) return 'Не заполнено';
  if (field?.definition) return formatFieldValue(field.definition, value);
  if (typeof value === 'boolean') return value ? 'Да' : 'Нет';
  return String(value);
}
export function fieldWaitDescription(config: BlockConfig, field?: ProcessField): string {
  const name = field?.label ?? 'Удалённое поле';
  switch (config.fieldWaitMode ?? 'filled') {
    case 'filled': return `Ожидаем заполнения поля «${name}»`;
    case 'changed': return `Ожидаем изменения поля «${name}» после входа в ожидание`;
    case 'equals': return `Ожидаем: «${name}» = ${describeFieldValue(field, config.typedValue)}`;
  }
}
