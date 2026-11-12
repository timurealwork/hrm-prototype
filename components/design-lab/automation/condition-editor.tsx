'use client';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { fields, newGroup, newRule, operators, operatorsForType, type ConditionGroup, type ProcessField } from '@/lib/automation/model';
import { FieldValueEditor } from '../field-value-editor';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';

export function ConditionEditor({
  group,
  onChange,
  depth = 0,
  processFields = fields,
  stages = [],
}: {
  group: ConditionGroup;
  onChange: (group: ConditionGroup) => void;
  depth?: number;
  processFields?: ProcessField[];
  stages?: StageDefinition[];
}) {
  const { state } = useHrm();
  return (
    <div className="bp-condition-group">
      <Choice
        label="Объединить условия"
        value={group.mode}
        options={[
          { value: 'and', label: 'Все условия — И' },
          { value: 'or', label: 'Любое условие — ИЛИ' },
        ]}
        onChange={(mode) => onChange({ ...group, mode: mode as 'and' | 'or' })}
      />
      {group.children.map((child) => (
        <div key={child.id} className="bp-condition-rule">
          {child.type === 'group' ? (
            <ConditionEditor
              depth={depth + 1}
              processFields={processFields}
              stages={stages}
              group={child}
              onChange={(next) =>
                onChange({
                  ...group,
                  children: group.children.map((item) => (item.id === child.id ? next : item)),
                })
              }
            />
          ) : (
            <>
              <Choice
                label="Поле"
                value={child.field}
                options={processFields}
                onChange={(field) =>
                  onChange({
                    ...group,
                    children: group.children.map((item) =>
                      item.id === child.id ? { ...child, field, operator: 'filled', value: '' } : item,
                    ),
                  })
                }
              />
              <Choice
                label="Сравнение"
                value={child.operator}
                options={operators.filter(operator => operatorsForType(processFields.find(field => field.value === child.field)?.type ?? 'text').includes(operator.value))}
                onChange={(operator) =>
                  onChange({
                    ...group,
                    children: group.children.map((item) =>
                      item.id === child.id ? { ...child, operator: operator as typeof child.operator } : item,
                    ),
                  })
                }
              />
              {!['filled', 'empty'].includes(child.operator) && (
                <FieldValueEditor
                  label="Значение"
                  state={state}
                  definition={{ ...(processFields.find(field => field.value === child.field)?.definition ?? { id: child.field, key: child.field, label: 'Значение', type: processFields.find(field => field.value === child.field)?.type === 'number' ? 'number' : 'text', scope: 'lead', source: 'system', section: '' }), ...(processFields.find(field => field.value === child.field)?.type === 'money' ? { type: 'number' as const } : {}), ...(child.field === 'stage' ? { type: 'enum' as const, choices: stages.map(stage => ({ id: stage.id, label: stage.title })) } : {}), required: false, multiple: child.operator === 'in' }}
                  value={child.operator === 'in' ? child.value.split(',').filter(Boolean) : processFields.find(field => field.value === child.field)?.type === 'boolean' ? child.value === 'true' ? true : child.value === 'false' ? false : null : ['number', 'money'].includes(processFields.find(field => field.value === child.field)?.type ?? '') ? child.value === '' ? null : Number(child.value) : child.value}
                  onChange={(value) =>
                    onChange({
                      ...group,
                      children: group.children.map((item) =>
                        item.id === child.id ? { ...child, value: Array.isArray(value) ? value.join(',') : value == null ? '' : String(value) } : item,
                      ),
                    })
                  }
                />
              )}
            </>
          )}
          <Button
            size={Size.Xs}
            type={Type.Flat}
            color={Color.Danger}
            onClick={() =>
              onChange({ ...group, children: group.children.filter((item) => item.id !== child.id) })
            }
          >
            Удалить условие
          </Button>
        </div>
      ))}
      <div className="bp-row">
        <Button
          size={Size.Xs}
          type={Type.Flat}
          onClick={() => onChange({ ...group, children: [...group.children, newRule()] })}
        >
          + Условие
        </Button>
        <Button
          size={Size.Xs}
          type={Type.Flat}
          disabled={depth >= 7}
          onClick={() => onChange({ ...group, children: [...group.children, newGroup()] })}
        >
          + Группа
        </Button>
      </div>
    </div>
  );
}
