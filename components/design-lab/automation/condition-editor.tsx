'use client';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { fields, newGroup, newRule, operators, operatorsForType, type ConditionGroup, type Operator, type ProcessField } from '@/lib/automation/model';
import { FieldValueEditor } from '../field-value-editor';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { EditorChoice, EditorInput, fieldChoices } from './editor-field';
import { RuleSection } from './rule-section';

export function ConditionEditor({ group, onChange, depth = 0, embedded = false, processFields = fields, stages = [] }: {
  group: ConditionGroup; onChange: (group: ConditionGroup) => void; depth?: number; embedded?: boolean; processFields?: ProcessField[]; stages?: StageDefinition[];
}) {
  const { state } = useHrm();
  const several = group.children.length > 1;
  function move(from: number, to: number) {
    if (from < 0 || from >= group.children.length || to < 0 || to >= group.children.length || from === to) return;
    const children = [...group.children]; children.splice(to, 0, children.splice(from, 1)[0]); onChange({ ...group, children });
  }
  return <div className="bp-stack bp-conditions">
    {several && <EditorChoice label="Объединить условия" value={group.mode} options={[{ value: 'and', label: 'Все условия — И' }, { value: 'or', label: 'Любое условие — ИЛИ' }]} onChange={mode => onChange({ ...group, mode: mode as 'and' | 'or' })} />}
    {group.children.map((child, index) => {
      const field = child.type === 'rule' ? processFields.find(item => item.value === child.field) : undefined;
      const set = (patch: Record<string, unknown>) => onChange({ ...group, children: group.children.map(item => item.id === child.id ? { ...child, ...patch } as typeof child : item) });
      const setMembership = child.type === 'rule' && ['in', 'notin'].includes(child.operator);
      return <RuleSection key={child.id} label={child.type === 'group' ? 'Группа' : 'Если'} description={child.type === 'group' ? 'Вложенные условия проверяются вместе' : 'Если выполнилось — действие запускается'} tone="condition"
        dragKey={several ? `conditions:${group.id}` : undefined} index={index} onDropIndex={from => move(from, index)}
        first={index === 0} last={index === group.children.length - 1} onUp={several ? () => move(index, index - 1) : undefined} onDown={several ? () => move(index, index + 1) : undefined}
        onRemove={() => onChange({ ...group, children: group.children.filter(item => item.id !== child.id) })}>
        {child.type === 'group' ? <ConditionEditor embedded depth={depth + 1} processFields={processFields} stages={stages} group={child} onChange={next => onChange({ ...group, children: group.children.map(item => item.id === child.id ? next : item) })} /> : <>
          <EditorChoice label="Поле" value={child.field} options={fieldChoices(processFields)} onChange={next => set({ field: next, operator: 'filled', value: '' })} />
          <EditorChoice label="Оператор" value={child.operator} disabled={!field} options={operators.filter(operator => field && operatorsForType(field.type).includes(operator.value))} onChange={operator => set({ operator: operator as Operator, value: '' })} />
          {field && !['filled', 'empty', ''].includes(child.operator) && (setMembership && !['enum', 'choice', 'stage'].includes(field.type)
            ? <EditorInput label="Значения через запятую" value={child.value} onChange={event => set({ value: event.target.value })} />
            : <FieldValueEditor size={Size.Sm} label="Значение" state={state}
              definition={{ ...(field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'enum' : field.type, scope: 'lead', source: 'system', section: '' }), ...(field.type === 'money' ? { type: 'number' as const } : {}), ...(field.type === 'stage' ? { type: 'enum' as const, choices: stages.map(stage => ({ id: stage.id, label: stage.title })) } : {}), required: false, multiple: setMembership }}
              value={setMembership ? child.value.split(',').filter(Boolean) : field.type === 'boolean' ? child.value === 'true' ? true : child.value === 'false' ? false : null : ['number', 'money'].includes(field.type) ? child.value === '' ? null : Number(child.value) : child.value}
              onChange={value => set({ value: Array.isArray(value) ? value.join(',') : value == null ? '' : String(value) })} />)}
        </>}
      </RuleSection>;
    })}
    <div className="bp-row">
      <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} onClick={() => onChange({ ...group, children: [...group.children, { ...newRule(), field: '', operator: '' as Operator }] })}>Условие</Button>
      <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} disabled={depth >= 7} onClick={() => onChange({ ...group, children: [...group.children, { ...newGroup(), children: [] }] })}>Группа условий</Button>
    </div>
  </div>;
}
