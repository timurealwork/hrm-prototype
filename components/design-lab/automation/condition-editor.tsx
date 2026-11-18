'use client';
import { useState, type KeyboardEvent } from 'react';
import { BlockVariant, Button, Card, CardVariant, Color, IconButton, Label, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { GripVertical, Plus, X } from 'lucide-react';
import { fields, newGroup, newRule, operators, operatorsForType, type ConditionGroup, type Operator, type Predicate, type ProcessField } from '@/lib/automation/model';
import { FieldValueEditor } from '../field-value-editor';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { EditorChoice, EditorInput, fieldChoices, readableFieldLabel } from './editor-field';
import { RuleSection, ruleSectionStartsOpen } from './rule-section';

function conditionSummary(child: Predicate | ConditionGroup, processFields: ProcessField[]): string | undefined {
  if (child.type === 'group') {
    if (child.children.length === 0) return undefined;
    const mode = child.mode === 'or' ? 'Любое — ИЛИ' : 'Все — И';
    return `${mode} · ${child.children.length}`;
  }
  if (!child.field) return undefined;
  const field = processFields.find((item) => item.value === child.field);
  const fieldLabel = field ? readableFieldLabel(field) : child.field;
  const operator = operators.find((item) => item.value === child.operator);
  return operator ? `${fieldLabel} · ${operator.label}` : fieldLabel;
}

function emptyRule(): Predicate {
  return { id: crypto.randomUUID(), type: 'rule', field: '', operator: '' as Operator, value: '' };
}

/** Catalog `stage` may be an enum. Funnel stage ids still come from the existing type === 'stage' editor override. */
function ruleProcessField(child: Predicate | ConditionGroup, processFields: ProcessField[]): ProcessField | undefined {
  if (child.type !== 'rule') return undefined;
  const field = processFields.find((item) => item.value === child.field);
  if (!field || child.field !== 'stage' || field.type === 'stage') return field;
  return { ...field, type: 'stage' };
}

/** Cards UI only. Empty rules have no stored subject, so «Поле» is remembered by predicate id. */
function cardSubject(field: string, pendingField: boolean): '' | 'stage' | 'field' {
  if (!field) return pendingField ? 'field' : '';
  if (field === 'stage') return pendingField ? 'field' : 'stage';
  return 'field';
}

export function ConditionEditor({ group, onChange, depth = 0, embedded = false, processFields = fields, stages = [], appearance = 'accordion', joinFromStart = false }: {
  group: ConditionGroup;
  onChange: (group: ConditionGroup) => void;
  depth?: number;
  embedded?: boolean;
  processFields?: ProcessField[];
  stages?: StageDefinition[];
  appearance?: 'accordion' | 'cards';
  /** The trigger row already shows «Если», so every condition row uses И / Или. */
  joinFromStart?: boolean;
}) {
  const { state } = useHrm();
  const [fieldSubjectById, setFieldSubjectById] = useState<Record<string, 'field'>>({});
  const several = group.children.length > 1;
  function forgetFieldSubject(id: string) {
    setFieldSubjectById((current) => {
      if (current[id] !== 'field') return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }
  function onJoinKeyDown(mode: 'and' | 'or', event: KeyboardEvent<HTMLSpanElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onChange({ ...group, mode });
  }
  function move(from: number, to: number) {
    if (from < 0 || from >= group.children.length || to < 0 || to >= group.children.length || from === to) return;
    const children = [...group.children]; children.splice(to, 0, children.splice(from, 1)[0]); onChange({ ...group, children });
  }
  function append(child: Predicate | ConditionGroup) {
    onChange({ ...group, children: [...group.children, child] });
  }
  if (appearance === 'cards') {
    return (
      <div className={depth > 0 ? 'bp-rule-rows bp-conditions-nested' : 'bp-rule-rows'}>
        {group.children.map((child, index) => {
          const field = ruleProcessField(child, processFields);
          const set = (patch: Record<string, unknown>) => onChange({ ...group, children: group.children.map(item => item.id === child.id ? { ...child, ...patch } as typeof child : item) });
          const setMembership = child.type === 'rule' && ['in', 'notin'].includes(child.operator);
          const subject = child.type === 'rule' ? cardSubject(child.field, fieldSubjectById[child.id] === 'field') : '';
          const ruleField = child.type === 'rule' && subject === 'field' && child.field === 'stage' ? undefined : field;
          const identity = `${child.type === 'group' ? 'Группа' : 'Условие'} ${index + 1}`;
          return (
            <Card
              key={child.id}
              size={Size.Xs}
              variant={CardVariant.Basic}
              className="bp-rule-row"
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes('application/hrm-rule')) event.preventDefault();
              }}
              onDrop={(event) => {
                try {
                  const value = JSON.parse(event.dataTransfer.getData('application/hrm-rule'));
                  if (value.key === `conditions:${group.id}` && Number.isInteger(value.index)) {
                    event.preventDefault();
                    event.stopPropagation();
                    move(value.index, index);
                  }
                } catch {
                  /* Other canvas drags belong to React Flow. */
                }
              }}
            >
              <div className="bp-rule-row-head">
                <div className="bp-rule-row-badges">
                  <IconButton
                    className="bp-rule-drag"
                    icon={GripVertical}
                    type={Type.Ghost}
                    color={Color.Secondary}
                    size={Size.Sm}
                    aria-label={`Переместить: ${identity}`}
                    title="Перетащите или нажмите стрелки"
                    draggable={several}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('application/hrm-rule', JSON.stringify({ key: `conditions:${group.id}`, index }));
                      event.dataTransfer.effectAllowed = 'move';
                      event.stopPropagation();
                    }}
                    onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
                      if (event.key === 'ArrowUp') { event.preventDefault(); move(index, index - 1); }
                      if (event.key === 'ArrowDown') { event.preventDefault(); move(index, index + 1); }
                    }}
                  />
                  {index === 0 && !joinFromStart ? (
                    <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Если</Label>
                  ) : (
                    <>
                      <Label type={group.mode === 'or' ? Type.Flat : Type.Fill} color={Color.Brand} size={Size.Sm} role="button" tabIndex={0} aria-pressed={group.mode !== 'or'} onClick={() => onChange({ ...group, mode: 'and' })} onKeyDown={(event) => onJoinKeyDown('and', event)}>И</Label>
                      <Label type={group.mode === 'or' ? Type.Fill : Type.Flat} color={Color.Brand} size={Size.Sm} role="button" tabIndex={0} aria-pressed={group.mode === 'or'} onClick={() => onChange({ ...group, mode: 'or' })} onKeyDown={(event) => onJoinKeyDown('or', event)}>Или</Label>
                    </>
                  )}
                </div>
                <Button
                  iconOnly={X}
                  type={Type.Ghost}
                  color={Color.Secondary}
                  size={Size.Sm}
                  aria-label={`Удалить: ${identity}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    forgetFieldSubject(child.id);
                    onChange({ ...group, children: group.children.filter(item => item.id !== child.id) });
                  }}
                />
              </div>
              <div className="bp-rule-row-fields">
                {child.type === 'group' ? (
                  <ConditionEditor appearance="cards" embedded depth={depth + 1} processFields={processFields} stages={stages} group={child} onChange={next => onChange({ ...group, children: group.children.map(item => item.id === child.id ? next : item) })} />
                ) : (
                  <>
                    <EditorChoice
                      size={Size.Sm}
                      label="Событие"
                      placeholder="Выбрать из списка"
                      value={subject}
                      options={[{ value: 'stage', label: 'Этап' }, { value: 'field', label: 'Поле' }]}
                      onChange={(next) => {
                        if (next === 'stage') {
                          forgetFieldSubject(child.id);
                          if (child.field !== 'stage') set({ field: 'stage', operator: '' as Operator, value: '' });
                          return;
                        }
                        if (next === 'field') setFieldSubjectById((current) => current[child.id] === 'field' ? current : { ...current, [child.id]: 'field' });
                      }}
                    />
                    {subject === 'stage' && (
                      <EditorChoice
                        size={Size.Sm}
                        label="Оператор"
                        placeholder="Выбрать из списка"
                        value={child.operator}
                        options={operators.filter(operator => operatorsForType('stage').includes(operator.value))}
                        onChange={operator => set({ operator: operator as Operator, value: '' })}
                      />
                    )}
                    {subject === 'field' && (
                      <>
                        <EditorChoice
                          size={Size.Sm}
                          label="Поле"
                          placeholder="Выбрать из списка"
                          value={child.field === 'stage' ? '' : child.field}
                          options={fieldChoices(processFields.filter(item => item.value !== 'stage'))}
                          onChange={next => {
                            forgetFieldSubject(child.id);
                            set({ field: next, operator: '' as Operator, value: '' });
                          }}
                        />
                        <EditorChoice
                          size={Size.Sm}
                          label="Оператор"
                          placeholder="Выбрать из списка"
                          value={child.field === 'stage' ? '' : child.operator}
                          disabled={!ruleField}
                          options={operators.filter(operator => ruleField && operatorsForType(ruleField.type).includes(operator.value))}
                          onChange={operator => set({ operator: operator as Operator, value: '' })}
                        />
                      </>
                    )}
                    {ruleField && !['filled', 'empty', ''].includes(child.operator) && (setMembership && !['enum', 'choice', 'stage'].includes(ruleField.type)
                      ? <EditorInput size={Size.Sm} label="Значение" value={child.value} onChange={event => set({ value: event.target.value })} />
                      : <FieldValueEditor size={Size.Sm} label="Значение" state={state}
                        definition={{ ...(ruleField.definition ?? { id: ruleField.value, key: ruleField.value, label: ruleField.label, type: ruleField.type === 'stage' ? 'enum' : ruleField.type, scope: 'lead', source: 'system', section: '' }), ...(ruleField.type === 'money' ? { type: 'number' as const } : {}), ...(ruleField.type === 'stage' ? { type: 'enum' as const, choices: stages.map(stage => ({ id: stage.id, label: stage.title })) } : {}), required: false, multiple: setMembership }}
                        value={setMembership ? child.value.split(',').filter(Boolean) : ruleField.type === 'boolean' ? child.value === 'true' ? true : child.value === 'false' ? false : null : ['number', 'money'].includes(ruleField.type) ? child.value === '' ? null : Number(child.value) : child.value}
                        onChange={value => set({ value: Array.isArray(value) ? value.join(',') : value == null ? '' : String(value) })} />)}
                  </>
                )}
              </div>
            </Card>
          );
        })}
        {(depth > 0 || !embedded) && (
          <div className="bp-rule-card-actions">
            <Button size={Size.Xs} type={Type.Flat} color={Color.Brand} iconLeft={Plus} onClick={(event) => { event.stopPropagation(); append(emptyRule()); }}>Условие</Button>
          </div>
        )}
      </div>
    );
  }
  return <div className={embedded ? 'bp-stack bp-conditions bp-conditions-nested' : 'bp-stack bp-conditions'}>
    {several && <EditorChoice label="Объединить условия" value={group.mode} options={[{ value: 'and', label: 'Все условия — И' }, { value: 'or', label: 'Любое условие — ИЛИ' }]} onChange={mode => onChange({ ...group, mode: mode as 'and' | 'or' })} />}
    {group.children.map((child, index) => {
      const field = ruleProcessField(child, processFields);
      const set = (patch: Record<string, unknown>) => onChange({ ...group, children: group.children.map(item => item.id === child.id ? { ...child, ...patch } as typeof child : item) });
      const setMembership = child.type === 'rule' && ['in', 'notin'].includes(child.operator);
      const configured = child.type === 'group' ? child.children.length > 0 : Boolean(child.field && child.operator);
      const summary = conditionSummary(child, processFields);
      return <RuleSection
        key={child.id}
        label={child.type === 'group' ? 'Группа' : 'Условие'}
        itemNumber={index + 1}
        summary={summary}
        description={child.type === 'group' ? 'Вложенные условия проверяются вместе' : 'Если выполнилось — действие запускается'}
        configured={configured}
        defaultOpen={ruleSectionStartsOpen(configured, index, group.children.length)}
        variant={depth % 2 === 0 ? BlockVariant.Secondary : BlockVariant.Basic}
        tone="condition"
        dragKey={several ? `conditions:${group.id}` : undefined}
        index={index}
        onDropIndex={from => move(from, index)}
        first={index === 0}
        last={index === group.children.length - 1}
        onUp={several ? () => move(index, index - 1) : undefined}
        onDown={several ? () => move(index, index + 1) : undefined}
        onRemove={() => onChange({ ...group, children: group.children.filter(item => item.id !== child.id) })}
      >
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
      <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} onClick={() => onChange({ ...group, children: [...group.children, { ...newRule(), field: '', operator: '' as Operator }] })}>Добавить условие</Button>
      <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} disabled={depth >= 7} onClick={() => onChange({ ...group, children: [...group.children, { ...newGroup(), children: [] }] })}>Добавить группу</Button>
    </div>
  </div>;
}
