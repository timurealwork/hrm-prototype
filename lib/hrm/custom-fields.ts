import type { FieldDefinition, FieldType, HrmState, LeadRecord } from './model.ts';
import type { Automation, ConditionGroup, ProcessField } from '../automation/model.ts';
import { fields } from '../automation/model.ts';
import { funnelFieldBindings } from './compat.ts';

export const customTypes: { value: FieldType; label: string }[] = [
  ['text', 'Строка'], ['textarea', 'Многострочный текст'], ['enum', 'Список'],
  ['datetime', 'Дата и время'], ['date', 'Дата'], ['time', 'Время'],
  ['richtext', 'Форматированный текст'], ['address', 'Адрес'], ['url', 'Ссылка'],
  ['file', 'Файл'], ['money', 'Деньги'], ['boolean', 'Да / Нет'], ['number', 'Число'],
  ['email', 'Email'], ['phone', 'Телефон'], ['employee', 'Сотрудник'], ['entity', 'Кандидат CRM'],
].map(([value, label]) => ({ value: value as FieldType, label }));

export function present(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === 'string') return !!value.trim();
  if (Array.isArray(value)) return value.some(present);
  if (typeof value === 'object') return 'amount' in value ? present(value.amount) : Object.keys(value).length > 0;
  return true;
}
export function fieldOptions(definition: FieldDefinition) {
  return definition.choices?.map(option => ({ value: option.id, label: option.label }))
    ?? definition.options?.map(value => ({ value, label: value })) ?? [];
}
export function readField(state: HrmState, lead: LeadRecord, id: string): unknown {
  if (id === 'owner') return lead.owner;
  if (id === 'stage') return lead.stageId;
  const definition = state.definitions[id] ?? Object.values(state.definitions).find(item => item.key === id);
  if (!definition) return undefined;
  const values = definition.scope === 'candidate' ? lead.snapshot?.candidateValues ?? state.candidates[lead.candidateId]?.values : lead.values;
  return values?.[definition.id]?.value;
}
export function processFields(state: HrmState, funnelId: string): ProcessField[] {
  const funnel = state.funnels.find(item => item.id === funnelId);
  const bindings = new Map((funnel ? funnelFieldBindings(state, funnel) : []).map(binding => [binding.fieldId, binding]));
  const systemFields = new Set(fields.map(field => field.value));
  const result = new Map(fields.filter(field => ['stage', 'owner'].includes(field.value)).map(field => [field.value, field]));
  for (const definition of Object.values(state.definitions)) {
    if (definition.retired || definition.funnelId && definition.funnelId !== funnelId) continue;
    const binding = bindings.get(definition.id);
    if (binding?.enabled === false) continue;
    if (definition.source !== 'custom' && !binding && !systemFields.has(definition.key)) continue;
    if (definition.key === 'stage' || definition.key === 'owner') continue;
    const field: ProcessField = { value: definition.source === 'custom' ? definition.id : definition.key, label: definition.label, type: definition.type, definition };
    result.set(field.value, field);
  }
  return [...result.values()];
}
export function validateFieldValue(def: FieldDefinition, value: unknown, required = def.required): string {
  if (!present(value)) return required ? 'Заполните обязательное поле.' : '';
  const settings = def.settings ?? {};
  const text = String(value);
  if (def.type === 'boolean') return typeof value === 'boolean' ? '' : 'Выберите Да, Нет или Не выбрано.';
  if (def.type === 'enum' || def.type === 'choice') {
    const values = def.multiple ? value : [value];
    return !Array.isArray(values) || values.some(item => !fieldOptions(def).some(option => option.value === item)) ? 'Выберите существующие варианты списка.' : '';
  }
  if (def.type === 'number' || def.type === 'money') {
    const amount = def.type === 'money' && value && typeof value === 'object' && 'amount' in value ? value.amount : value;
    if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Введите число.';
    if (settings.integer && !Number.isInteger(amount)) return 'Введите целое число.';
    if (settings.min !== undefined && amount < settings.min) return `Минимум: ${settings.min}.`;
    if (settings.max !== undefined && amount > settings.max) return `Максимум: ${settings.max}.`;
    if (settings.precision !== undefined && Math.abs(amount - Number(amount.toFixed(settings.precision))) > 1e-9) return `Допустимо знаков после запятой: ${settings.precision}.`;
    if (def.type === 'money' && (!value || typeof value !== 'object' || !('currency' in value) || !/^[A-Z]{3}$/.test(String(value.currency)))) return 'Укажите валюту из трёх букв.';
    return '';
  }
  if (def.type === 'file') {
    const items = Array.isArray(value) ? value : [value];
    return items.some(item => !item || typeof item !== 'object' || !('id' in item) || !('name' in item) || !('size' in item)) ? 'Файл должен быть сохранён в хранилище.' : '';
  }
  if (def.type === 'repeat') {
    return Array.isArray(value) && value.every(item => item && typeof item.id === 'string' && typeof item.kind === 'string'
      && item.kind.trim() && (!def.options || def.options.includes(item.kind)))
      && new Set(value.map(item => item.id)).size === value.length ? '' : 'Укажите вид документа в каждой записи.';
  }
  if (typeof value !== 'string' && def.type !== 'entity') return 'Введите текстовое значение.';
  if (settings.maxLength !== undefined && text.length > settings.maxLength) return `Максимальная длина: ${settings.maxLength}.`;
  if (def.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Введите корректный email.';
  if (def.type === 'phone' && (!/^\+?[\d ()-]{7,25}$/.test(text) || text.replace(/\D/g, '').length < 7 || text.replace(/\D/g, '').length > 15)) return 'Введите корректный телефон.';
  if (def.type === 'masked' && def.mask && text.replace(/\D/g, '').length !== def.mask.replace(/[^X0-9]/g, '').length) return 'Введите полное значение по формату.';
  if (def.type === 'url') { try { if (!['http:', 'https:'].includes(new URL(text).protocol)) return 'Разрешены ссылки http и https.'; } catch { return 'Введите полный URL.'; } }
  if (def.type === 'date') { const date = new Date(text + 'T00:00:00Z'); if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== text) return 'Укажите существующую дату.'; }
  if (def.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) return 'Укажите время ЧЧ:ММ.';
  if (def.type === 'datetime' && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(text) || !Number.isFinite(Date.parse(text)) || new Date(text).toISOString() !== text)) return 'Укажите дату и время.';
  if (settings.pattern) { try { if (!new RegExp(settings.pattern, 'u').test(text)) return 'Значение не соответствует заданному формату.'; } catch { return 'Некорректное регулярное выражение в настройках поля.'; } }
  return '';
}
export function createCustomField(state: HrmState, funnelId: string, input: Omit<FieldDefinition, 'id' | 'key' | 'source'> & { id?: string }): FieldDefinition {
  const funnel = state.funnels.find(item => item.id === funnelId);
  if (!funnel) throw new Error('Воронка не найдена.');
  if (!input.label.trim()) throw new Error('Введите название поля.');
  if (!['candidate', 'lead'].includes(input.scope)) throw new Error('Выберите область использования поля.');
  const id = input.id || crypto.randomUUID();
  if (state.definitions[id]) throw new Error('Поле с таким ID уже существует.');
  const def: FieldDefinition = { ...structuredClone(input), id, key: id, label: input.label.trim(), source: 'custom', funnelId: input.scope === 'lead' ? funnelId : undefined };
  if (!customTypes.some(item => item.value === def.type)) throw new Error('Выберите поддерживаемый тип поля.');
  validateDefinition(def);
  const error = validateFieldValue(def, def.defaultValue, false);
  if (error) throw new Error('Значение по умолчанию: ' + error);
  state.definitions[id] = def;
  const targets = def.scope === 'candidate' ? state.funnels : [funnel];
  for (const target of targets) target.bindings.push({ fieldId: id, fromStageId: target.startStageId, required: !!def.required, enabled: true });
  for (const lead of Object.values(state.leads)) {
    if (!lead.active || def.scope === 'lead' && lead.funnelId !== funnelId) continue;
    const owner = def.scope === 'candidate' ? state.candidates[lead.candidateId] : lead;
    if (def.defaultValue !== undefined && owner.values[id] === undefined) owner.values[id] = { value: structuredClone(def.defaultValue) };
  }
  return def;
}
export function validateDefinition(def: FieldDefinition) {
  const settings = def.settings ?? {};
  if (settings.min !== undefined && settings.max !== undefined && settings.min > settings.max) throw new Error('Минимум больше максимума.');
  if (settings.precision !== undefined && (!Number.isInteger(settings.precision) || settings.precision < 0 || settings.precision > 10)) throw new Error('Точность: от 0 до 10.');
  if (settings.maxLength !== undefined && (!Number.isInteger(settings.maxLength) || settings.maxLength < 1)) throw new Error('Максимальная длина должна быть положительной.');
  if (settings.pattern) { try { new RegExp(settings.pattern, 'u'); } catch { throw new Error('Некорректное регулярное выражение.'); } }
  if (def.type === 'enum' && (!def.choices?.length || def.choices.some(item => !item.label.trim()) || new Set(def.choices.map(item => item.id)).size !== def.choices.length)) throw new Error('Добавьте варианты списка с уникальными ID и названиями.');
  if (settings.maxSize !== undefined && (!Number.isFinite(settings.maxSize) || settings.maxSize <= 0)) throw new Error('Укажите положительный размер файла.');
}
export function initializeCustomDefaults(state: HrmState, lead: LeadRecord) {
  for (const def of Object.values(state.definitions)) {
    if (def.source !== 'custom' || def.retired || def.funnelId && def.funnelId !== lead.funnelId) continue;
    const owner = def.scope === 'candidate' ? state.candidates[lead.candidateId] : lead;
    if (def.defaultValue !== undefined && owner.values[def.id] === undefined) owner.values[def.id] = { value: structuredClone(def.defaultValue) };
  }
}
export function automationFieldNodes(process: Automation, field: string): string[] {
  function groupUses(group?: ConditionGroup): boolean {
    return !!group?.children.some(child => child.type === 'group' ? groupUses(child) : child.field === field);
  }
  const usesField = (action: { field?: string; message?: string; subject?: string }) =>
    action.field === field || [action.message, action.subject].some(text => text?.includes('{{' + field + '}}'));
  return process.nodes.filter(({ config }) => usesField(config)
    || config.activation?.field === field
    || config.triggers?.some(usesField)
    || config.actions?.some(usesField)
    || groupUses(config.condition)
    || config.groups?.some(group => groupUses(group.condition) || group.actions.some(usesField))).map(node => node.title);
}

export function fieldDependencies(state: HrmState, fieldId: string): string[] {
  const result: string[] = [];
  function check(process: Automation, prefix: string) {
    for (const title of automationFieldNodes(process, fieldId)) result.push(prefix + ' / ' + process.name + ' / ' + title);
  }
  for (const funnel of state.funnels) for (const process of funnel.automations ?? []) { check(process, funnel.title); if (process.published) check(process.published, funnel.title + ' · опубликован'); }
  return [...new Set(result)];
}
export function formatFieldValue(def: FieldDefinition, value: unknown): string {
  if (!present(value)) return 'Не заполнено';
  if (def.type === 'boolean') return value === true ? 'Да' : 'Нет';
  if (def.type === 'enum' || def.type === 'choice') return (Array.isArray(value) ? value : [value]).map(item => fieldOptions(def).find(option => option.value === item)?.label ?? String(item)).join(', ');
  if (def.type === 'money' && typeof value === 'object' && value && 'amount' in value && 'currency' in value) return `${Number(value.amount).toLocaleString('ru-RU', { maximumFractionDigits: def.settings?.precision ?? 2 })} ${value.currency}`;
  if (def.type === 'datetime') return new Date(String(value)).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });
  if (def.type === 'repeat' && Array.isArray(value)) return value.map(item => item.kind).filter(Boolean).join(', ');
  if (Array.isArray(value)) return value.map(item => typeof item === 'object' && item && 'name' in item ? item.name : String(item)).join(', ');
  return String(value);
}
