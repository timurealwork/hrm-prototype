'use client';

import { useState } from 'react';
import { Button, Card, CheckBox, Color, Input, ListItem, Select, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Plus, Trash2, Workflow } from 'lucide-react';
import { actionOptions, newGroup, newLeadGroup, outputBranch, type ActionConfig, type Automation, type AutomationEdge, type AutomationNode, type LeadGroup, type ProcessField } from '@/lib/automation/model';
import type { StageDefinition } from '@/lib/hrm/model';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { Choice } from '../kit-field';
import { DateTimeField, employeeOptions, FieldValueEditor } from '../field-value-editor';
import { ConditionEditor } from './condition-editor';

export function LeadProperties({ node, process, stages, fields, onChange }: {
  node: AutomationNode; process: Automation; stages: StageDefinition[]; fields: ProcessField[];
  onChange: (node: AutomationNode, edges: AutomationEdge[]) => void;
}) {
  const groups = node.config.groups ?? [];
  const [activeId, setActiveId] = useState(groups[0]?.id);
  const [removing, setRemoving] = useState(false);
  const [expandedAction, setExpandedAction] = useState<string | null>(null);
  const [removingFallback, setRemovingFallback] = useState(false);
  const group = groups.find(group => group.id === activeId) ?? groups[0];
  const index = groups.findIndex(item => item.id === group?.id);
  function update(next: LeadGroup[], edges = process.edges) {
    onChange({ ...node, config: { ...node.config, groups: next } }, edges);
  }
  function patch(patch: Partial<LeadGroup>) {
    update(groups.map(item => item.id === group.id ? { ...item, ...patch } : item));
  }
  function move(offset: number) {
    const next = [...groups];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    update(next);
  }
  const connected = group && process.edges.filter(edge => edge.source === node.id && outputBranch(node, edge.branch) === group.outputId);
  function removeGroup() {
    update(groups.filter(item => item.id !== group.id), process.edges.filter(edge => edge.source !== node.id || outputBranch(node, edge.branch) !== group.outputId));
    setRemoving(false);
  }
  return <div className="bp-stack">
    <Choice size={Size.Xs} label="Какие группы выполнять" value={node.config.groupMode ?? 'first'} options={[{ value: 'first', label: 'Первую подходящую' }, { value: 'all', label: 'Все подходящие' }]} onChange={groupMode => onChange({ ...node, config: { ...node.config, groupMode: groupMode as 'first' | 'all' } }, process.edges)} />
    <Text variant="c2">{node.config.groupMode === 'all' ? 'При входе проверяем условия всех групп. Подходящие группы выполняют действия по порядку, затем активируют свои выходы.' : 'Выполняется первая подходящая группа в списке. Остальные пропускаются.'} Между нодами процесс идёт по связям. Без условий группа подходит сразу.</Text>
    <Choice size={Size.Xs} label="Группа условий и действий" value={group?.id ?? ''} options={groups.map((item, index) => ({ value: item.id, label: `${index + 1}. ${item.title}` }))} onChange={id => { setActiveId(id); setRemoving(false); }} />
    <Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => { const next = { ...newLeadGroup(), title: `Группа ${groups.length + 1}` }; update([...groups, next]); setActiveId(next.id); setRemoving(false); }}>Добавить группу</Button>
    {group && <>
      <div className="bp-row">
        <Button type={Type.Flat} size={Size.Xs} iconLeft={ArrowUp} disabled={index === 0} onClick={() => move(-1)}>Выше</Button>
        <Button type={Type.Flat} size={Size.Xs} iconLeft={ArrowDown} disabled={index === groups.length - 1} onClick={() => move(1)}>Ниже</Button>
        <Button type={Type.Flat} size={Size.Xs} color={Color.Danger} iconLeft={Trash2} disabled={groups.length === 1} onClick={() => connected?.length ? setRemoving(true) : removeGroup()}>Удалить группу</Button>
      </div>
      {removing && <Card size={Size.Xs}><Card.Content className="bp-stack"><Text>Будут удалены группа и связи её выхода: {connected?.length}.</Text><div className="bp-row"><Button type={Type.Flat} size={Size.Xs} onClick={() => setRemoving(false)}>Отмена</Button><Button size={Size.Xs} color={Color.Danger} onClick={removeGroup}>Удалить группу и связи</Button></div></Card.Content></Card>}
      <Input size={Size.Xs} label="Название группы и выхода" value={group.title} onChange={event => patch({ title: event.target.value })} />
      <Text weight="bold">Условия</Text>
      {group.condition?.children.length ? <ConditionEditor group={group.condition} processFields={fields} stages={stages} onChange={condition => patch({ condition })} /> : <>
        <Text variant="c2">Без условий — выполнить сразу при входе на ноду.</Text>
        <Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => patch({ condition: newGroup() })}>Добавить условие</Button>
      </>}
      <div className="bp-divider" />
      <Text weight="bold">Действия · {group.actions.length}</Text>
      {!group.actions.length && <Text variant="c2">Добавьте действия или используйте группу только для выбора выхода.</Text>}
      {group.actions.map((action, actionIndex) => <Card size={Size.Xs} key={action.id}>
        <Card.Header><ListItem size={Size.Sm} wrapText={false} iconLeft={Workflow} iconRight={expandedAction === action.id ? ChevronUp : ChevronDown} aria-expanded={expandedAction === action.id} onClick={() => setExpandedAction(expandedAction === action.id ? null : action.id)}>{actionIndex + 1}. {actionOptions.find(option => option.value === action.action)?.label}</ListItem></Card.Header>
        {expandedAction === action.id && <><Card.Content className="bp-stack">
          <LeadActionEditor action={action} stages={stages} fields={fields} onChange={next => patch({ actions: group.actions.map(item => item.id === action.id ? next : item) })} />
        </Card.Content>
        <Card.Footer>
          <Button type={Type.Flat} size={Size.Xs} aria-label={`Действие ${actionIndex + 1} выше`} iconOnly={ArrowUp} disabled={actionIndex === 0} onClick={() => { const next = [...group.actions]; [next[actionIndex - 1], next[actionIndex]] = [next[actionIndex], next[actionIndex - 1]]; patch({ actions: next }); }} />
          <Button type={Type.Flat} size={Size.Xs} aria-label={`Действие ${actionIndex + 1} ниже`} iconOnly={ArrowDown} disabled={actionIndex === group.actions.length - 1} onClick={() => { const next = [...group.actions]; [next[actionIndex + 1], next[actionIndex]] = [next[actionIndex], next[actionIndex + 1]]; patch({ actions: next }); }} />
          <Button type={Type.Flat} size={Size.Xs} color={Color.Danger} iconLeft={Trash2} onClick={() => patch({ actions: group.actions.filter(item => item.id !== action.id) })}>Удалить действие</Button>
        </Card.Footer></>}
      </Card>)}
      <Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => { const id = crypto.randomUUID(); patch({ actions: [...group.actions, { id, action: 'assign-owner' }] }); setExpandedAction(id); }}>Добавить действие</Button>
      <Text variant="c2">После действий процесс пойдёт по выходу «{group.title}».</Text>
    </>}
    <div className="bp-divider" />
    <CheckBox label="Выход, если ни одна группа не подошла" checked={node.config.fallbackEnabled !== false} onChange={event => {
      if (!event.target.checked && process.edges.some(edge => edge.source === node.id && outputBranch(node, edge.branch) === 'default')) { setRemovingFallback(true); return; }
      onChange({ ...node, config: { ...node.config, fallbackEnabled: event.target.checked } }, process.edges);
    }} />
    {removingFallback && <div className="bp-stack"><Text variant="c2">Удалить выход «Иначе» вместе с его связями?</Text><div className="bp-row"><Button size={Size.Xs} type={Type.Flat} onClick={() => setRemovingFallback(false)}>Отмена</Button><Button size={Size.Xs} color={Color.Danger} onClick={() => { onChange({ ...node, config: { ...node.config, fallbackEnabled: false } }, process.edges.filter(edge => edge.source !== node.id || outputBranch(node, edge.branch) !== 'default')); setRemovingFallback(false); }}>Удалить выход и связи</Button></div></div>}
    {node.config.fallbackEnabled !== false && <Input size={Size.Xs} label="Название выхода «Иначе»" value={node.config.fallbackTitle ?? 'Иначе'} onChange={event => onChange({ ...node, config: { ...node.config, fallbackTitle: event.target.value } }, process.edges)} />}
  </div>;
}

function LeadActionEditor({ action, stages, fields, onChange }: { action: ActionConfig; stages: StageDefinition[]; fields: ProcessField[]; onChange: (action: ActionConfig) => void }) {
  const { state } = useHrm();
  const patch = (patch: Partial<ActionConfig>) => onChange({ ...action, ...patch });
  const employees = [{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)];
  const field = fields.find(field => field.value === action.field);
  return <>
    <Choice size={Size.Xs} label="Действие с лидом" value={action.action ?? ''} options={actionOptions} onChange={kind => onChange({ id: action.id, action: kind as ActionConfig['action'] })} />
    {action.action === 'assign-owner' && <Select size={Size.Xs} label="Ответственный" value={action.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />}
    {action.action === 'set-field' && <>
      <Choice size={Size.Xs} label="Поле" value={action.field ?? ''} options={fields.filter(field => field.value !== 'stage')} onChange={field => patch({ field, typedValue: undefined, value: '' })} />
      {field && <FieldValueEditor key={field.value} label="Новое значение" state={state} definition={{ ...(field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type, scope: 'lead', source: 'system', section: '' }), required: false }} value={action.typedValue !== undefined ? action.typedValue : action.value ?? null} onChange={value => patch({ typedValue: value, value: value == null ? '' : String(value) })} />}
    </>}
    {action.action === 'stage-transition' && <Choice size={Size.Xs} label="Целевой этап" value={action.stageId ?? ''} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={stageId => patch({ stageId })} />}
    {['task', 'notify'].includes(action.action ?? '') && <>
      <Input size={Size.Xs} label={action.action === 'task' ? 'Название задачи' : 'Заголовок уведомления'} value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      {action.action === 'notify' ? <Select size={Size.Xs} label="Получатель в HRM" value={action.recipient || null} options={employees} onValueChange={recipient => patch({ recipient: recipient ?? '' })} /> : <>
        <Select size={Size.Xs} label="Постановщик" value={action.creator || null} options={employees} onValueChange={creator => patch({ creator: creator ?? '' })} />
        <Select size={Size.Xs} label="Исполнитель" value={action.owner || null} options={employees} onValueChange={owner => patch({ owner: owner ?? '' })} />
        <DateTimeField label="Крайний срок" value={action.deadline} onChange={deadline => patch({ deadline })} />
        <CheckBox label="Ожидать завершения задачи" checked={!!action.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
      </>}
      <TextArea size={Size.Xs} label={action.action === 'task' ? 'Описание задачи' : 'Текст уведомления'} value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <Select size={Size.Xs} label="Вставить поле в текст" value={null} options={[...fields, { value: 'lead.id', label: 'ID лида' }, { value: 'process.name', label: 'Название процесса' }]} onValueChange={field => { if (field) patch({ message: (action.message ?? '') + `{{${field}}}` }); }} />
    </>}
  </>;
}
