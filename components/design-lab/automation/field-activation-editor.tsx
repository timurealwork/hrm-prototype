'use client';

import { Size } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { activationComparisonField, activationOperatorOptions, fieldActivationIssue } from '@/lib/automation/field-activation';
import type { NodeActivation, ProcessField } from '@/lib/automation/model';
import { fieldOptions, readField } from '@/lib/hrm/custom-fields';
import { comparisonValuePresent, type ConditionOperator } from '@/lib/hrm/field-comparison';
import { ComparisonValueInput } from '../comparison-value-input';
import { employeeOptions } from '../field-value-editor';
import { EditorChoice, fieldChoices } from './editor-field';

export function FieldActivationEditor({ activation, fields, funnelId, onChange }: {
  activation: NodeActivation;
  fields: ProcessField[];
  funnelId: string;
  onChange: (patch: Partial<NodeActivation>) => void;
}) {
  const { state } = useHrm();
  const availableFields = fields.filter(field => field.value !== 'stage');
  const field = availableFields.find(item => item.value === activation.field);
  const comparison = field && activationComparisonField(field);
  const rule = activation.fieldCondition;
  const legacyFilled = !rule && activation.fieldMode === 'filled';
  const operator = rule ? rule.op ?? '' : legacyFilled ? 'legacy-filled' : 'changed';
  const operators = comparison ? activationOperatorOptions(comparison) : [];
  const optionLabels = new Map(field?.definition && field.definition.type !== 'employee'
    ? fieldOptions(field.definition).map(option => [option.value, option.label])
    : []);
  const hasComparison = !!rule?.op && rule.op !== 'changed';
  if (comparison && field && hasComparison) {
    if (comparison.type === 'employee') comparison.options = employeeOptions(state).map(option => option.value);
    else if (field.type === 'entity') {
      for (const candidate of Object.values(state.candidates)) {
        if (!candidate.mergedInto) optionLabels.set(String(candidate.id), `${candidate.values['system:name']?.value ?? 'Кандидат'} · ${candidate.id}`);
      }
      comparison.options = [...optionLabels.keys()];
    } else if (!comparison.options.length && ['enum', 'choice', 'multi'].includes(comparison.type)) {
      const observed = Object.values(state.leads)
        .filter(lead => lead.funnelId === funnelId)
        .flatMap(lead => readField(state, lead, field.value))
        .filter(value => comparisonValuePresent(value) && (typeof value === 'string' || typeof value === 'number'));
      comparison.options = [...new Set(observed.map(String))];
    }
  }

  return <>
    <EditorChoice size={Size.Sm} label="Поле" placeholder="Выбрать из списка" value={activation.field ?? ''}
      options={fieldChoices(availableFields)} onChange={value => {
        if (value !== activation.field) onChange({ field: value, fieldMode: undefined, fieldCondition: { op: '' } });
      }} />
    {comparison && <EditorChoice size={Size.Sm} label="Оператор" placeholder="Выбрать из списка" value={operator}
      options={legacyFilled ? [{ value: 'legacy-filled', label: 'Поле заполнено при входе' }, ...operators] : operators}
      onChange={value => {
        if (value !== 'legacy-filled' && (value !== operator || !rule)) {
          onChange({ fieldMode: undefined, fieldCondition: { op: value as ConditionOperator | 'changed' } });
        }
      }} />}
    {field && comparison && rule?.op && rule.op !== 'changed' && <ComparisonValueInput
      size={Size.Sm}
      key={`${field.value}:${rule.op}`}
      label="Значение"
      field={comparison}
      condition={rule}
      failure={rule.value || rule.values?.length || rule.from && rule.to ? fieldActivationIssue(activation, field) : undefined}
      optionLabel={value => optionLabels.get(value) ?? value}
      onChange={patch => onChange({ fieldCondition: { ...rule, ...patch } })}
    />}
  </>;
}
