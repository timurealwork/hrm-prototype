'use client';
import { Button, ButtonDrop, Card, CardVariant, CheckBox, Color, IconButton, Modal, Separator, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { actionOptions, entryNodes, newGroup, newLeadGroup, outputBranch, ports, type ActionConfig, type Automation, type AutomationEdge, type AutomationNode, type LeadGroup, type NodeActivation, type Operator, type ProcessField } from '@/lib/automation/model';
import { activationOptions } from '@/lib/automation/standard-node';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { DateTimeField, employeeOptions, FieldValueEditor } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, fieldChoices } from './editor-field';
import { ConditionEditor } from './condition-editor';
import { RuleSection } from './rule-section';

export function LeadProperties({ node, process, stages, fields, onChange, onEntry }: {
  node: AutomationNode; process: Automation; stages: StageDefinition[]; fields: ProcessField[];
  onChange: (node: AutomationNode, edges: AutomationEdge[]) => void; onEntry?: () => void;
}) {
  const groups = node.config.groups ?? [];
  const [activeId, setActiveId] = useState<string | null>(groups[0]?.id ?? null);
  const [renaming, setRenaming] = useState(false);
  const [confirm, setConfirm] = useState<'group' | 'fallback' | null>(null);
  const group = activeId === null ? undefined : groups.find(item => item.id === activeId) ?? groups[0];
  const isEntry = entryNodes(process)[0]?.id === node.id;
  const activation = node.config.activation;
  const stageOptions = stages.map(stage => ({ value: stage.id, label: stage.title }));
  const patchConfig = (patch: Partial<AutomationNode['config']>, edges = process.edges) => onChange({ ...node, config: { ...node.config, ...patch } }, edges);
  const updateGroups = (next: LeadGroup[], edges = process.edges) => patchConfig({ groups: next }, edges);
  function patchGroup(patch: Partial<LeadGroup>) {
    if (!group) return;
    patchConfig({ groups: groups.map(item => item.id === group.id ? { ...item, ...patch } : item),
      ...(patch.condition?.children.length && node.config.standard && node.config.onNoMatch !== 'wait' ? { fallbackEnabled: true } : {}),
    });
  }
  function removeGroup() {
    if (!group) return;
    const removed = new Set([group.outputId, ...(node.outputs ?? []).filter(port => port.branch === group.outputId).map(port => port.id)]);
    updateGroups(groups.filter(item => item.id !== group.id), process.edges.filter(edge => edge.source !== node.id || !removed.has(edge.branch)));
    setActiveId(groups.find(item => item.id !== group.id)?.id ?? null); setConfirm(null);
  }
  function setPolicy(policy: 'else' | 'wait') {
    const connected = process.edges.some(edge => edge.source === node.id && outputBranch(node, edge.branch) === 'default');
    if (policy === 'wait' && connected) { setConfirm('fallback'); return; }
    patchConfig({ onNoMatch: policy, fallbackEnabled: policy === 'else' });
  }
  function patchActivation(patch: Partial<NodeActivation>) {
    if (activation) patchConfig({ activation: { ...activation, ...patch } });
  }
  function moveGroup(from: number, to: number) {
    if (from < 0 || to < 0 || from >= groups.length || to >= groups.length || from === to) return;
    const next = [...groups]; next.splice(to, 0, next.splice(from, 1)[0]); updateGroups(next);
  }
  function moveAction(from: number, to: number) {
    if (!group || from < 0 || to < 0 || from >= group.actions.length || to >= group.actions.length || from === to) return;
    const actions = [...group.actions]; actions.splice(to, 0, actions.splice(from, 1)[0]); patchGroup({ actions });
  }
  return <div className="bp-stack bp-node-rules">
    <RuleSection label="ТРИГГЕР" description={isEntry ? 'Когда начинается процесс' : 'Когда нода выполняет правила'}>
      <EditorChoice label="Событие" value={activation?.event ?? ''}
        options={[...(!isEntry ? [{ value: '', label: 'При входе по связи' }] : []), ...activationOptions.filter(option => isEntry || option.value !== 'lead-created')]}
        onChange={event => patchConfig({ activation: event ? { event: event as NodeActivation['event'], ...(event === 'field-changed' ? { fieldMode: 'filled' as const } : {}) } : undefined })} />
      {activation?.event === 'field-changed' && <>
        <EditorChoice label="Поле триггера" value={activation.field ?? ''} options={fieldChoices(fields.filter(field => field.value !== 'stage'))} onChange={field => patchActivation({ field })} />
        <EditorChoice label="Режим проверки" value={activation.fieldMode ?? 'changed'} options={[{ value: 'filled', label: 'Поле заполнено' }, { value: 'changed', label: 'Ждать следующего изменения' }]} onChange={fieldMode => patchActivation({ fieldMode: fieldMode as 'filled' | 'changed' })} />
        <Text variant="b3" className="bp-rule-hint">{activation.fieldMode === 'filled' ? 'Заполненное поле пропускает поток сразу. «Нет» и 0 — заполненные значения.' : isEntry ? 'Запуск при фактическом изменении значения. Повторное сохранение не запускает процесс.' : 'Ждём изменения значения после входа на ноду, включая очистку поля.'}</Text>
      </>}
      {activation?.event === 'stage-changed' && <>
        <EditorChoice label="Исходный этап" value={activation.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patchActivation({ fromStageId: fromStageId || undefined })} />
        <EditorChoice label="Целевой этап" value={activation.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patchActivation({ stageId: stageId || undefined })} />
      </>}
      {isEntry ? <Text variant="b3" className="bp-rule-hint">Точка запуска · без входящих связей</Text> : activation && onEntry && <Button size={Size.Sm} type={Type.Flat} disabled={process.edges.some(edge => edge.target === node.id)} onClick={onEntry}>Сделать точкой запуска</Button>}
    </RuleSection>
    {groups.length > 1 && <EditorChoice label="Выполнение групп" value={node.config.groupMode ?? 'first'} options={[{ value: 'first', label: 'Первая подходящая' }, { value: 'all', label: 'Все подходящие' }]} onChange={groupMode => patchConfig({ groupMode: groupMode as 'first' | 'all' })} />}
    {groups.map((item, index) => (
      <Card
        key={item.id}
        size={Size.Xs}
        variant={CardVariant.Secondary}
        className="bp-rule-group"
        role="group"
        aria-label={`Группа правил ${index + 1}`}
      >
        <Card.Header className="bp-rule-group-header">
          <Button type={Type.Flat} size={Size.Sm} color={Color.Secondary} iconLeft={group?.id === item.id ? ChevronDown : ChevronRight} aria-expanded={group?.id === item.id} onClick={() => { setActiveId(group?.id === item.id ? null : item.id); setRenaming(false); }}>{item.title === 'Далее' ? `Группа ${index + 1}` : item.title}</Button>
          <Card.Actions>
            <ButtonDrop iconOnly size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label={`Настройки группы ${index + 1}`} items={[
              { value: 'rename', label: 'Переименовать', onClick: () => { setActiveId(item.id); setRenaming(true); } },
              { value: 'up', label: 'Выше', disabled: index === 0, onClick: () => moveGroup(index, index - 1) },
              { value: 'down', label: 'Ниже', disabled: index === groups.length - 1, onClick: () => moveGroup(index, index + 1) },
              { value: 'remove', label: 'Удалить группу', disabled: groups.length === 1, onClick: () => { setActiveId(item.id); setConfirm('group'); } },
            ]} />
          </Card.Actions>
        </Card.Header>
        {group?.id === item.id && (
          <Card.Content className="bp-stack bp-rule-group-content">
            {renaming && <EditorInput label="Название группы" value={group.title} onChange={event => patchGroup({ title: event.target.value })} suffix={<IconButton icon={X} type={Type.Flat} size={Size.Sm} color={Color.Secondary} aria-label="Закончить переименование" onClick={() => setRenaming(false)} />} />}
            {group.condition?.children.length ? <ConditionEditor embedded group={group.condition} processFields={fields} stages={stages} onChange={condition => patchGroup({ condition })} /> : <div className="bp-rule-empty-condition"><Text variant="b3" className="bp-rule-hint">Без условий — выполнить при срабатывании ноды</Text><Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => patchGroup({ condition: { ...newGroup(), children: [{ id: crypto.randomUUID(), type: 'rule', field: '', operator: '' as Operator, value: '' }] } })}>Условие</Button></div>}
            <div className="bp-stack bp-action-list">
              {group.actions.map((action, actionIndex) => (
                <RuleSection
                  key={action.id}
                  framed={false}
                  label="ДЕЙСТВИЕ"
                  description="Выполняется после условий"
                  tone="action"
                  dragKey={`actions:${group.id}`}
                  index={actionIndex}
                  onDropIndex={from => moveAction(from, actionIndex)}
                  first={actionIndex === 0}
                  last={actionIndex === group.actions.length - 1}
                  onUp={group.actions.length > 1 ? () => moveAction(actionIndex, actionIndex - 1) : undefined}
                  onDown={group.actions.length > 1 ? () => moveAction(actionIndex, actionIndex + 1) : undefined}
                  onRemove={() => patchGroup({ actions: group.actions.filter(value => value.id !== action.id) })}
                >
                  <LeadActionEditor action={action} stages={stages} fields={fields} onChange={next => patchGroup({ actions: group.actions.map(value => value.id === action.id ? next : value) })} />
                </RuleSection>
              ))}
              <Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => patchGroup({ actions: [...group.actions, { id: crypto.randomUUID() }] })}>Действие</Button>
            </div>
            <RuleSection framed={false} label="ВЫХОД" description="Куда направить результат" tone="output">
              <Text variant="b3" className="bp-rule-hint">Перейти на выход</Text>
              <EditorChoice label="Выход группы" value={group.outputPortId ?? group.outputId} options={ports(node).filter(port => outputBranch(node, port.id) !== 'default').map(port => ({ value: port.id, label: port.id === group.outputId && group.title === 'Далее' ? 'Далее' : port.title }))} onChange={outputPortId => patchGroup({ outputPortId })} />
            </RuleSection>
          </Card.Content>
        )}
      </Card>
    ))}
    <Button type={Type.Flat} size={Size.Sm} iconLeft={Plus} onClick={() => { const next = { ...newLeadGroup(), title: `Группа ${groups.length + 1}` }; updateGroups([...groups, next]); setActiveId(next.id); setRenaming(false); }}>Группа правил</Button>
    <Separator margin="var(--bp-gap-sections) 0 0" width="100%" />
    <div className="bp-no-match">
      <Text variant="b2" weight="medium">Если ни одна группа не подошла</Text>
      <EditorChoice label="Поведение ноды" value={node.config.onNoMatch ?? 'else'} options={[{ value: 'else', label: 'Продолжить по «Иначе»' }, { value: 'wait', label: 'Ждать выполнения условий' }]} onChange={value => setPolicy(value as 'else' | 'wait')} />
      <Text variant="b3" className="bp-rule-hint">{node.config.onNoMatch === 'wait' ? 'Условия перепроверяются при изменении данных. Отдельная задача не создаётся.' : 'После проверки всех групп поток перейдёт на «Иначе».'}</Text>
    </div>
    {confirm && <Modal open size={Size.Sm} title={confirm === 'group' ? 'Удалить группу?' : 'Переключить на ожидание?'} subtitle={confirm === 'group' ? (group?.title || undefined) : 'Если ни одна группа не подошла'} onOpenChange={open => { if (!open) setConfirm(null); }} bottomSlot={<div className="bp-modal-footer"><Button type={Type.Flat} size={Size.Sm} onClick={() => setConfirm(null)}>Отмена</Button><Button type={Type.Fill} size={Size.Sm} color={Color.Danger} onClick={() => {
      if (confirm === 'group') removeGroup();
      else { patchConfig({ onNoMatch: 'wait', fallbackEnabled: false }, process.edges.filter(edge => edge.source !== node.id || outputBranch(node, edge.branch) !== 'default')); setConfirm(null); }
    }}>Подтвердить</Button></div>}><Text>{confirm === 'group' ? 'Группа и связи её выхода будут удалены.' : 'Выход «Иначе» и его связи будут удалены. Нода будет ждать выполнения условий.'}</Text></Modal>}
  </div>;
}

export function LeadActionEditor({ action, stages, fields, onChange }: { action: ActionConfig; stages: StageDefinition[]; fields: ProcessField[]; onChange: (action: ActionConfig) => void }) {
  const { state } = useHrm();
  const patch = (next: Partial<ActionConfig>) => onChange({ ...action, ...next });
  const employees = [{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)];
  const field = fields.find(item => item.value === action.field);
  return <>
    <EditorChoice label="Тип действия" placeholder="Выберите тип действия" value={action.action ?? ''} options={actionOptions} onChange={kind => onChange({ id: action.id, action: kind as ActionConfig['action'], ...(kind === 'task' ? { waitForTask: true, owner: '{{owner}}', creator: '{{owner}}' } : kind === 'notify' ? { recipient: '{{owner}}' } : {}) })} />
    {action.action === 'assign-owner' && <EditorSelect label="Ответственный" value={action.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />}
    {action.action === 'set-field' && <>
      <EditorChoice label="Поле" value={action.field ?? ''} options={fieldChoices(fields.filter(item => item.value !== 'stage'))} onChange={field => patch({ field, typedValue: undefined, value: '' })} />
      {field && <FieldValueEditor size={Size.Sm} key={field.value} label="Новое значение" state={state} definition={{ ...(field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type, scope: 'lead', source: 'system', section: '' }), required: false }} value={action.typedValue ?? action.value} onChange={typedValue => patch({ typedValue })} />}
    </>}
    {action.action === 'stage-transition' && <EditorChoice label="Целевой этап" value={action.stageId ?? ''} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={stageId => patch({ stageId })} />}
    {['notify', 'task'].includes(action.action ?? '') && <>
      <EditorInput label={action.action === 'task' ? 'Название задачи' : 'Заголовок уведомления'} value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      {action.action === 'notify' ? <EditorSelect label="Получатель в HRM" value={action.recipient || null} options={employees} onValueChange={recipient => patch({ recipient: recipient ?? '' })} /> : <>
        <EditorSelect label="Постановщик" value={action.creator || null} options={employees} onValueChange={creator => patch({ creator: creator ?? '' })} />
        <EditorSelect label="Исполнитель" value={action.owner || null} options={employees} onValueChange={owner => patch({ owner: owner ?? '' })} />
        <DateTimeField size={Size.Sm} label="Начало" value={action.startsAt} onChange={startsAt => patch({ startsAt })} />
        <DateTimeField size={Size.Sm} label="Окончание" value={action.endsAt} onChange={endsAt => patch({ endsAt })} />
        <DateTimeField size={Size.Sm} label="Крайний срок" value={action.deadline} onChange={deadline => patch({ deadline })} />
        <CheckBox label="Важная задача" checked={!!action.important} onChange={event => patch({ important: event.target.checked })} />
        <CheckBox label="Разрешить изменение крайнего срока" checked={!!action.allowDeadlineChange} onChange={event => patch({ allowDeadlineChange: event.target.checked })} />
        <CheckBox label="Ожидать завершения задачи" checked={!!action.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
        <div className="lab-field-grid"><EditorNumber label="Плановые часы" min={0} value={Math.floor((action.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (action.plannedMinutes ?? 0) % 60 })} /><EditorNumber label="Минуты" min={0} max={59} value={(action.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((action.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
        <EditorInput label="Теги через запятую" value={(action.tags ?? []).join(', ')} onChange={event => patch({ tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })} />
      </>}
      <EditorTextArea label={action.action === 'task' ? 'Описание задачи' : 'Текст уведомления'} value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <EditorSelect label="Вставить поле в текст" value={null} options={fieldChoices([...fields, { value: 'lead.id', label: 'ID лида', type: 'text' }, { value: 'process.name', label: 'Название процесса', type: 'text' }, { value: 'run.id', label: 'ID запуска', type: 'text' }])} onValueChange={field => { if (field) patch({ message: (action.message ?? '') + `{{${field}}}` }); }} />
    </>}
  </>;
}
