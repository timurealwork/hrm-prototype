'use client';
import { AccordionBlock, BlockVariant, Button, ButtonDrop, Card, CheckBox, Color, IconButton, Input, Label, Modal, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { GripVertical, Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { actionOptions, entryNodes, outputBranch, ports, type ActionConfig, type Automation, type AutomationEdge, type AutomationNode, type ConditionGroup, type LeadGroup, type NodeActivation, type Operator, type Predicate, type ProcessField } from '@/lib/automation/model';
import { activationOptions } from '@/lib/automation/standard-node';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { DateTimeField, employeeOptions, FieldValueEditor } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, fieldChoices } from './editor-field';
import { ConditionEditor } from './condition-editor';
import { RuleHint } from './rule-section';

const noMatchHelp = 'Продолжить по «Иначе»: после проверки всех групп поток переходит на этот выход. Ждать выполнения условий: условия перепроверяются при изменении данных, отдельная задача не создаётся. Если у выхода «Иначе» есть связи, переключение на ожидание запрашивает подтверждение и удаляет их.';

function emptyRule(): Predicate {
  return { id: crypto.randomUUID(), type: 'rule', field: '', operator: '' as Operator, value: '' };
}

function withChild(condition: ConditionGroup | undefined, child: Predicate | ConditionGroup): ConditionGroup {
  if (condition) return { ...condition, children: [...condition.children, child] };
  return { id: crypto.randomUUID(), type: 'group', mode: 'and', children: [child] };
}

export function messageFieldChoices(fields: readonly ProcessField[]) {
  return fieldChoices([...fields, { value: 'lead.id', label: 'ID лида', type: 'text' }, { value: 'process.name', label: 'Название процесса', type: 'text' }, { value: 'run.id', label: 'ID запуска', type: 'text' }]);
}

/** Open the secondary task block when a value beyond the default owner placeholder is already stored. */
export function taskSecondaryOpen(value: {
  creator?: string;
  startsAt?: string;
  endsAt?: string;
  important?: boolean;
  allowDeadlineChange?: boolean;
  waitForTask?: boolean;
  plannedMinutes?: number;
  tags?: string[];
}) {
  return Boolean(
    (value.creator && value.creator !== '{{owner}}')
    || value.startsAt
    || value.endsAt
    || value.important
    || value.allowDeadlineChange
    || value.waitForTask === false
    || (value.plannedMinutes ?? 0) > 0
    || (value.tags ?? []).some((tag) => tag.trim()),
  );
}

export function InsertFieldButton({ options, onInsert }: { options: readonly { value: string; label: string }[]; onInsert: (key: string) => void }) {
  return (
    <div className="bp-row bp-section-title">
      <ButtonDrop
        type={Type.Ghost}
        color={Color.Secondary}
        size={Size.Xs}
        placeholder="Вставить поле"
        matchTriggerWidth={false}
        items={options.map((option) => ({
          value: option.value,
          label: option.label,
          onClick: () => onInsert(option.value),
        }))}
      />
    </div>
  );
}

export function TaskSecondarySettings({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AccordionBlock
      className="bp-rule-accordion"
      size={Size.Xs}
      variant={BlockVariant.Secondary}
      title="Дополнительные параметры"
      titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium }}
      defaultOpen={open}
    >
      <div className="bp-stack bp-rule-fields">{children}</div>
    </AccordionBlock>
  );
}

export function LeadProperties({ node, process, stages, fields, onChange, onEntry }: {
  node: AutomationNode; process: Automation; stages: StageDefinition[]; fields: ProcessField[];
  onChange: (node: AutomationNode, edges: AutomationEdge[]) => void; onEntry?: () => void;
}) {
  const groups = node.config.groups ?? [];
  const [openSeedId, setOpenSeedId] = useState<string | null>(groups[0]?.id ?? null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirm, setConfirm] = useState<{ kind: 'group' | 'fallback'; groupId?: string } | null>(null);
  const isEntry = entryNodes(process)[0]?.id === node.id;
  const activation = node.config.activation;
  const stageOptions = stages.map(stage => ({ value: stage.id, label: stage.title }));
  const renameTarget = renameId ? groups.find(item => item.id === renameId) : undefined;
  const confirmGroup = confirm?.kind === 'group' && confirm.groupId
    ? groups.find(item => item.id === confirm.groupId)
    : undefined;
  const policy = node.config.onNoMatch ?? 'else';
  const patchConfig = (patch: Partial<AutomationNode['config']>, edges = process.edges) => onChange({ ...node, config: { ...node.config, ...patch } }, edges);
  const updateGroups = (next: LeadGroup[], edges = process.edges) => patchConfig({ groups: next }, edges);
  function patchGroup(groupId: string, patch: Partial<LeadGroup>) {
    patchConfig({
      groups: groups.map(item => item.id === groupId ? { ...item, ...patch } : item),
      ...(patch.condition?.children.length && node.config.standard && node.config.onNoMatch !== 'wait' ? { fallbackEnabled: true } : {}),
    });
  }
  function removeGroup(groupId: string) {
    const target = groups.find(item => item.id === groupId);
    if (!target) return;
    const removed = new Set([target.outputId, ...(node.outputs ?? []).filter(port => port.branch === target.outputId).map(port => port.id)]);
    updateGroups(groups.filter(item => item.id !== groupId), process.edges.filter(edge => edge.source !== node.id || !removed.has(edge.branch)));
    if (openSeedId === groupId) setOpenSeedId(groups.find(item => item.id !== groupId)?.id ?? null);
    setConfirm(null);
  }
  function setPolicy(next: 'else' | 'wait') {
    const connected = process.edges.some(edge => edge.source === node.id && outputBranch(node, edge.branch) === 'default');
    if (next === 'wait' && connected) { setConfirm({ kind: 'fallback' }); return; }
    patchConfig({ onNoMatch: next, fallbackEnabled: next === 'else' });
  }
  function patchActivation(patch: Partial<NodeActivation>) {
    if (activation) patchConfig({ activation: { ...activation, ...patch } });
  }
  function moveGroup(from: number, to: number) {
    if (from < 0 || to < 0 || from >= groups.length || to >= groups.length || from === to) return;
    const next = [...groups]; next.splice(to, 0, next.splice(from, 1)[0]); updateGroups(next);
  }
  function moveAction(groupId: string, from: number, to: number) {
    const target = groups.find(item => item.id === groupId);
    if (!target || from < 0 || to < 0 || from >= target.actions.length || to >= target.actions.length || from === to) return;
    const actions = [...target.actions]; actions.splice(to, 0, actions.splice(from, 1)[0]); patchGroup(groupId, { actions });
  }
  function openRename(groupId: string) {
    const target = groups.find(item => item.id === groupId);
    if (!target) return;
    setRenameId(groupId);
    setRenameValue(target.title);
  }
  function commitRename() {
    if (!renameId) return;
    const title = renameValue.trim();
    if (title) patchGroup(renameId, { title });
    setRenameId(null);
    setRenameValue('');
  }
  const triggerOptions = [...(!isEntry ? [{ value: '', label: 'При входе по связи' }] : []), ...activationOptions.filter(option => isEntry || option.value !== 'lead-created')];
  function setTrigger(event: string) {
    patchConfig({ activation: event ? { event: event as NodeActivation['event'], ...(event === 'field-changed' ? { fieldMode: 'filled' as const } : {}) } : undefined });
  }
  return <div className="bp-stack bp-node-rules">
    {groups.length > 1 && <EditorChoice label="Выполнение групп" value={node.config.groupMode ?? 'first'} options={[{ value: 'first', label: 'Первая подходящая' }, { value: 'all', label: 'Все подходящие' }]} onChange={groupMode => patchConfig({ groupMode: groupMode as 'first' | 'all' })} />}
    {groups.map((item, index) => {
      const title = item.title === 'Далее' ? `Группа ${index + 1}` : item.title;
      const outputOptions = ports(node).filter(port => outputBranch(node, port.id) !== 'default').map(port => ({ value: port.id, label: port.id === item.outputId && item.title === 'Далее' ? 'Далее' : port.title }));
      const outputValue = item.outputPortId ?? item.outputId;
      function resetOutput() {
        patchGroup(item.id, { outputPortId: item.outputId });
      }
      return (
        <div key={item.id} className="bp-rule-cards">
          {groups.length > 1 && (
            <div className="bp-rule-card-heading">
              <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>{title}</Text>
              <ButtonDrop
                iconOnly
                size={Size.Xs}
                type={Type.Ghost}
                color={Color.Secondary}
                aria-label={`Настройки группы ${index + 1}`}
                items={[
                  { value: 'rename', label: 'Переименовать', onClick: () => openRename(item.id) },
                  { value: 'up', label: 'Выше', disabled: index === 0, onClick: () => moveGroup(index, index - 1) },
                  { value: 'down', label: 'Ниже', disabled: index === groups.length - 1, onClick: () => moveGroup(index, index + 1) },
                  { value: 'remove', label: 'Удалить группу', onClick: () => setConfirm({ kind: 'group', groupId: item.id }) },
                ]}
              />
            </div>
          )}
            <Card size={Size.Sm} className="bp-rule-card">
              <div className="bp-rule-card-layout">
                <div className="bp-rule-card-heading">
                  <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Semibold}>Триггер</Text>
                  <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label={`Очистить триггер: ${title}`} onClick={(event) => { event.stopPropagation(); patchConfig({ activation: undefined, groups: groups.map(group => group.id === item.id && group.condition ? { ...group, condition: { ...group.condition, children: [] } } : group) }); }} />
                </div>
                <div className="bp-rule-card-body">
                  <Card size={Size.Xs} className="bp-rule-row">
                    <div className="bp-rule-row-head">
                      <div className="bp-rule-row-badges">
                        <IconButton className="bp-rule-drag" icon={GripVertical} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Триггер" disabled />
                        <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Если</Label>
                      </div>
                      <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label="Сбросить триггер" onClick={(event) => { event.stopPropagation(); setTrigger(''); }} />
                    </div>
                    <div className="bp-rule-row-fields">
                      <EditorChoice size={Size.Sm} label="Событие" placeholder="Выбрать из списка" value={activation?.event ?? ''} options={triggerOptions} onChange={setTrigger} />
                      {activation?.event === 'field-changed' && <>
                        <EditorChoice size={Size.Sm} label="Поле" placeholder="Выбрать из списка" value={activation.field ?? ''} options={fieldChoices(fields.filter(field => field.value !== 'stage'))} onChange={field => patchActivation({ field })} />
                        <EditorChoice size={Size.Sm} label="Режим проверки" placeholder="Выбрать из списка" value={activation.fieldMode ?? 'changed'} options={[{ value: 'filled', label: 'Поле заполнено' }, { value: 'changed', label: 'Ждать следующего изменения' }]} onChange={fieldMode => patchActivation({ fieldMode: fieldMode as 'filled' | 'changed' })} />
                      </>}
                      {activation?.event === 'stage-changed' && <>
                        <EditorChoice size={Size.Sm} label="Исходный этап" placeholder="Выбрать из списка" value={activation.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patchActivation({ fromStageId: fromStageId || undefined })} />
                        <EditorChoice size={Size.Sm} label="Целевой этап" placeholder="Выбрать из списка" value={activation.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patchActivation({ stageId: stageId || undefined })} />
                      </>}
                      {!isEntry && activation && onEntry && <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} disabled={process.edges.some(edge => edge.target === node.id)} onClick={onEntry}>Сделать точкой запуска</Button>}
                    </div>
                  </Card>
                  {item.condition && item.condition.children.length > 0 && (
                    <ConditionEditor appearance="cards" joinFromStart embedded group={item.condition} processFields={fields} stages={stages} onChange={condition => patchGroup(item.id, { condition })} />
                  )}
                  <div className="bp-rule-card-actions">
                    <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { condition: withChild(item.condition, emptyRule()) }); }}>Условие</Button>
                  </div>
                </div>
              </div>
            </Card>
            <Card size={Size.Sm} className="bp-rule-card">
              <div className="bp-rule-card-layout">
                <div className="bp-rule-card-heading">
                  <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Semibold}>Действие</Text>
                  <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label={`Очистить действия: ${title}`} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { actions: [] }); }} />
                </div>
                <div className="bp-rule-card-body">
                  {item.actions.length === 0 && (
                    <Card size={Size.Xs} className="bp-rule-row">
                      <div className="bp-rule-row-head">
                        <div className="bp-rule-row-badges">
                          <IconButton className="bp-rule-drag" icon={GripVertical} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Действие" disabled />
                          <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Действие</Label>
                        </div>
                      </div>
                      <div className="bp-rule-row-fields">
                        <LeadActionEditor presentation="card" action={{ id: `draft:${item.id}` }} stages={stages} fields={fields} onChange={next => patchGroup(item.id, { actions: [{ ...next, id: crypto.randomUUID() }] })} />
                      </div>
                    </Card>
                  )}
                  {item.actions.map((action, actionIndex) => (
                    <Card
                      key={action.id}
                      size={Size.Xs}
                      className="bp-rule-row"
                      onDragOver={(event) => { if (event.dataTransfer.types.includes('application/hrm-rule')) event.preventDefault(); }}
                      onDrop={(event) => {
                        try {
                          const value = JSON.parse(event.dataTransfer.getData('application/hrm-rule'));
                          if (value.key === `actions:${item.id}` && Number.isInteger(value.index)) {
                            event.preventDefault();
                            event.stopPropagation();
                            moveAction(item.id, value.index, actionIndex);
                          }
                        } catch { /* Canvas drags stay with React Flow. */ }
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
                            aria-label={`Переместить: Действие ${actionIndex + 1}`}
                            title="Перетащите или нажмите стрелки"
                            draggable={item.actions.length > 1}
                            onDragStart={(event) => {
                              event.dataTransfer.setData('application/hrm-rule', JSON.stringify({ key: `actions:${item.id}`, index: actionIndex }));
                              event.dataTransfer.effectAllowed = 'move';
                              event.stopPropagation();
                            }}
                            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
                              if (event.key === 'ArrowUp') { event.preventDefault(); moveAction(item.id, actionIndex, actionIndex - 1); }
                              if (event.key === 'ArrowDown') { event.preventDefault(); moveAction(item.id, actionIndex, actionIndex + 1); }
                            }}
                          />
                          <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Действие</Label>
                        </div>
                        <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label={`Удалить: Действие ${actionIndex + 1}`} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { actions: item.actions.filter(value => value.id !== action.id) }); }} />
                      </div>
                      <div className="bp-rule-row-fields">
                        <LeadActionEditor presentation="card" action={action} stages={stages} fields={fields} onChange={next => patchGroup(item.id, { actions: item.actions.map(value => value.id === action.id ? next : value) })} />
                      </div>
                    </Card>
                  ))}
                  <div className="bp-rule-card-actions">
                    <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { actions: [...item.actions, { id: crypto.randomUUID() }] }); }}>Действие</Button>
                  </div>
                </div>
              </div>
            </Card>
            <Card size={Size.Sm} className="bp-rule-card">
              <div className="bp-rule-card-layout">
                <div className="bp-rule-card-heading">
                  <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Semibold}>Выход</Text>
                  <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label={`Вернуть выход группы: ${title}`} onClick={(event) => { event.stopPropagation(); resetOutput(); }} />
                </div>
                <div className="bp-rule-card-body">
                  <Card size={Size.Xs} className="bp-rule-row">
                    <div className="bp-rule-row-head">
                      <div className="bp-rule-row-badges">
                        <IconButton className="bp-rule-drag" icon={GripVertical} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Выход группы" disabled />
                        <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Выход</Label>
                      </div>
                      <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Xs} aria-label={`Вернуть собственный выход: ${title}`} onClick={(event) => { event.stopPropagation(); resetOutput(); }} />
                    </div>
                    <div className="bp-rule-row-fields">
                      <EditorChoice size={Size.Sm} label="Значение" placeholder="Выбрать из списка" value={outputValue} options={outputOptions} onChange={outputPortId => patchGroup(item.id, { outputPortId })} />
                    </div>
                  </Card>
                </div>
              </div>
            </Card>
        </div>
      );
    })}
    <AccordionBlock
      className="bp-rule-accordion"
      size={Size.Xs}
      variant={BlockVariant.Secondary}
      title="Если ни одна группа не подошла"
      titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium }}
      description={policy === 'wait' ? 'Ждать выполнения условий' : 'Продолжить по «Иначе»'}
      subtitleProps={{ variant: TextVariant.B3, color: TextColor.Basic, shade: TextShade.Secondary }}
      headSlot={<RuleHint name="Если ни одна группа не подошла" text={noMatchHelp} />}
      defaultOpen={false}
    >
      <EditorChoice label="Поведение ноды" value={policy} options={[{ value: 'else', label: 'Продолжить по «Иначе»' }, { value: 'wait', label: 'Ждать выполнения условий' }]} onChange={value => setPolicy(value as 'else' | 'wait')} />
    </AccordionBlock>
    {renameId && (
      <Modal
        open
        size={Size.Sm}
        title="Переименовать группу"
        subtitle={renameTarget?.title || undefined}
        onOpenChange={open => { if (!open) { setRenameId(null); setRenameValue(''); } }}
        bottomSlot={
          <div className="bp-modal-footer">
            <Button type={Type.Flat} size={Size.Sm} onClick={() => { setRenameId(null); setRenameValue(''); }}>Отмена</Button>
            <Button type={Type.Fill} size={Size.Sm} disabled={!renameValue.trim()} onClick={commitRename}>Сохранить</Button>
          </div>
        }
      >
        <Input size={Size.Sm} label="Название группы" value={renameValue} onChange={event => setRenameValue(event.target.value)} />
      </Modal>
    )}
    {confirm && (
      <Modal
        open
        size={Size.Sm}
        title={confirm.kind === 'group' ? 'Удалить группу?' : 'Переключить на ожидание?'}
        subtitle={confirm.kind === 'group' ? (confirmGroup?.title || undefined) : 'Если ни одна группа не подошла'}
        onOpenChange={open => { if (!open) setConfirm(null); }}
        bottomSlot={
          <div className="bp-modal-footer">
            <Button type={Type.Flat} size={Size.Sm} onClick={() => setConfirm(null)}>Отмена</Button>
            <Button type={Type.Fill} size={Size.Sm} color={Color.Danger} onClick={() => {
              if (confirm.kind === 'group' && confirm.groupId) removeGroup(confirm.groupId);
              else {
                patchConfig({ onNoMatch: 'wait', fallbackEnabled: false }, process.edges.filter(edge => edge.source !== node.id || outputBranch(node, edge.branch) !== 'default'));
                setConfirm(null);
              }
            }}>Подтвердить</Button>
          </div>
        }
      >
        <Text>{confirm.kind === 'group' ? 'Группа и связи её выхода будут удалены.' : 'Выход «Иначе» и его связи будут удалены. Нода будет ждать выполнения условий.'}</Text>
      </Modal>
    )}
  </div>;
}

export function LeadActionEditor({ action, stages, fields, onChange, presentation = 'form' }: {
  action: ActionConfig; stages: StageDefinition[]; fields: ProcessField[]; onChange: (action: ActionConfig) => void; presentation?: 'form' | 'card';
}) {
  const { state } = useHrm();
  const patch = (next: Partial<ActionConfig>) => onChange({ ...action, ...next });
  const employees = [{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)];
  const field = fields.find(item => item.value === action.field);
  const insertOptions = messageFieldChoices(fields);
  const card = presentation === 'card';
  const fieldSize = Size.Sm;
  return <>
    <EditorChoice size={fieldSize} label={card ? 'Событие' : 'Тип действия'} placeholder={card ? 'Выбрать из списка' : 'Выберите тип действия'} value={action.action ?? ''} options={actionOptions} onChange={kind => onChange({ id: action.id, action: kind as ActionConfig['action'], ...(kind === 'task' ? { waitForTask: true, owner: '{{owner}}', creator: '{{owner}}' } : kind === 'notify' ? { recipient: '{{owner}}' } : {}) })} />
    {action.action === 'assign-owner' && <EditorSelect size={fieldSize} label="Ответственный" value={action.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />}
    {action.action === 'set-field' && <>
      <EditorChoice size={fieldSize} label="Поле" placeholder={card ? 'Выбрать из списка' : undefined} value={action.field ?? ''} options={fieldChoices(fields.filter(item => item.value !== 'stage'))} onChange={field => patch({ field, typedValue: undefined, value: '' })} />
      {field && <FieldValueEditor size={fieldSize} key={field.value} label={card ? 'Значение' : 'Новое значение'} state={state} definition={{ ...(field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type, scope: 'lead', source: 'system', section: '' }), required: false }} value={action.typedValue ?? action.value} onChange={typedValue => patch({ typedValue })} />}
    </>}
    {action.action === 'stage-transition' && <EditorChoice size={fieldSize} label="Целевой этап" value={action.stageId ?? ''} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={stageId => patch({ stageId })} />}
    {action.action === 'notify' && <>
      <EditorInput size={fieldSize} label="Заголовок уведомления" value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      <EditorSelect size={fieldSize} label="Получатель в HRM" value={action.recipient || null} options={employees} onValueChange={recipient => patch({ recipient: recipient ?? '' })} />
      <EditorTextArea size={fieldSize} label="Текст уведомления" value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <InsertFieldButton options={insertOptions} onInsert={key => patch({ message: (action.message ?? '') + `{{${key}}}` })} />
    </>}
    {action.action === 'task' && <>
      <EditorInput size={fieldSize} label="Название задачи" value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      <EditorSelect size={fieldSize} label="Исполнитель" value={action.owner || null} options={employees} onValueChange={owner => patch({ owner: owner ?? '' })} />
      <EditorTextArea size={fieldSize} label="Описание задачи" value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <InsertFieldButton options={insertOptions} onInsert={key => patch({ message: (action.message ?? '') + `{{${key}}}` })} />
      <DateTimeField size={fieldSize} label="Крайний срок" value={action.deadline} onChange={deadline => patch({ deadline })} />
      <TaskSecondarySettings open={taskSecondaryOpen(action)}>
        <EditorSelect size={fieldSize} label="Постановщик" value={action.creator || null} options={employees} onValueChange={creator => patch({ creator: creator ?? '' })} />
        <DateTimeField size={fieldSize} label="Начало" value={action.startsAt} onChange={startsAt => patch({ startsAt })} />
        <DateTimeField size={fieldSize} label="Окончание" value={action.endsAt} onChange={endsAt => patch({ endsAt })} />
        <CheckBox label="Важная задача" checked={!!action.important} onChange={event => patch({ important: event.target.checked })} />
        <CheckBox label="Разрешить изменение крайнего срока" checked={!!action.allowDeadlineChange} onChange={event => patch({ allowDeadlineChange: event.target.checked })} />
        <CheckBox label="Ожидать завершения задачи" checked={!!action.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
        <div className="lab-field-grid"><EditorNumber size={fieldSize} label="Плановые часы" min={0} value={Math.floor((action.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (action.plannedMinutes ?? 0) % 60 })} /><EditorNumber size={fieldSize} label="Минуты" min={0} max={59} value={(action.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((action.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
        <EditorInput size={fieldSize} label="Теги через запятую" value={(action.tags ?? []).join(', ')} onChange={event => patch({ tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })} />
      </TaskSecondarySettings>
    </>}
  </>;
}
