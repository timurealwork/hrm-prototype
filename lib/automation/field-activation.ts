import { sources } from '../../app/proto/lidy/crud-lidov/data.ts';
import { baseTypes, fields as library } from '../../app/proto/kartochka-kandidata/biblioteka-poley/data.ts';
import { fieldOptions } from '../hrm/custom-fields.ts';
import { comparisonOperatorOptions, conditionError, matchesFieldComparison, type ComparisonField, type FilterType } from '../hrm/field-comparison.ts';
import { sameFieldValue } from './field-wait.ts';
import type { NodeActivation, ProcessField, SimulationEvent } from './model.ts';

function comparisonType(field: ProcessField, key: string, libraryType: string): FilterType {
  if (baseTypes(libraryType).length > 1) return 'presence';
  if (['tags', 'directions'].includes(key) || field.definition?.multiple && ['enum', 'choice'].includes(field.type)) return 'multi';
  if (key === 'owner' || libraryType === 'пользователь') return 'employee';
  if (key === 'source') return 'enum';
  if (libraryType === 'телефон' || field.type === 'phone') return 'masked';
  if (libraryType === 'почта' || key === 'email') return 'email';
  if (field.type === 'money' || key === 'id') return 'number';
  if (field.type === 'entity') return 'choice';
  return field.type === 'stage' ? 'enum' : field.type;
}

export function activationComparisonField(field: ProcessField): ComparisonField {
  const definition = field.definition;
  const key = definition?.key ?? field.value;
  const libraryType = library.find(item => item.id === definition?.id)?.type ?? '';
  const type = comparisonType(field, key, libraryType);
  const options = key === 'source' ? [...sources] : definition ? fieldOptions(definition).map(option => option.value) : [];
  const mask = definition?.mask ?? (type === 'masked' && (field.type === 'phone' || /phone/i.test(key)) ? '+7 XXX XXX-XX-XX' : undefined);
  const fixedOptions = options.length > 0 && key !== 'source' && ['enum', 'choice', 'multi'].includes(type);
  return { key, type, options, mask, fixedOptions };
}

export function activationOperatorOptions(field: ComparisonField) {
  const operators = comparisonOperatorOptions(field).map(option =>
    option.value === 'in' && (field.type === 'enum' || field.type === 'choice') ? { ...option, label: 'Одно из' } : option);
  return [{ value: 'changed' as const, label: 'Любое изменение' }, ...operators];
}

export function activationOperatorLabel(activation: NodeActivation, field?: ProcessField): string {
  if (!activation.fieldCondition) return activation.fieldMode === 'filled' ? 'Поле заполнено при входе' : 'Следующее изменение';
  return (field && activationOperatorOptions(activationComparisonField(field)).find(option => option.value === activation.fieldCondition?.op)?.label)
    || 'Выберите оператор';
}

export function fieldActivationIssue(activation: NodeActivation, field: ProcessField): string | undefined {
  const rule = activation.fieldCondition;
  if (!rule) return;
  if (!rule.op) return 'Выберите оператор.';
  if (rule.op === 'changed') return;
  return conditionError(rule, activationComparisonField(field));
}

export function matchesFieldActivation(activation: NodeActivation, event: SimulationEvent, field: ProcessField): boolean {
  const rule = activation.fieldCondition;
  if (!rule?.op || sameFieldValue(event.oldValue, event.newValue, field)) return false;
  if (rule.op === 'changed') return true;
  const value = event.newValue;
  const comparable = field.type === 'money' && value && typeof value === 'object' && 'amount' in value ? value.amount : value;
  return matchesFieldComparison(comparable, rule, activationComparisonField(field));
}
