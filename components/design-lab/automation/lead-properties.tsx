'use client';
import { Accordion, Button, ButtonDrop, Card, CardVariant, CheckBox, Color, IconButton, Input, Label, ListItem, Modal, MultiTag, Popover, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, GripVertical, Plus, X } from 'lucide-react';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { actionOptions, entryNodes, outputBranch, type ActionConfig, type Automation, type AutomationEdge, type AutomationNode, type ConditionGroup, type LeadGroup, type NodeActivation, type Operator, type Predicate, type ProcessField } from '@/lib/automation/model';
import { activationOptions } from '@/lib/automation/standard-node';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { OptionPopoverList } from '../option-popover-list';
import { DateTimeField, employeeOptions, FieldValueEditor } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, fieldChoices } from './editor-field';
import { ConditionEditor } from './condition-editor';
import { FieldActivationEditor } from './field-activation-editor';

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
  const [open, setOpen] = useState(false);
  return <div className="bp-row bp-section-title">
    <Popover open={open} onOpenChange={setOpen}>
      <Popover.Trigger><Button type={Type.Ghost} color={Color.Secondary} size={Size.Xs} iconRight={ChevronDown}>Вставить поле</Button></Popover.Trigger>
      <Popover.Content align="start" className="lab-stage-popover" aria-label="Вставить поле">
        <OptionPopoverList options={options} optionLabel={option => option.label} searchLabel="Поиск поля"
          renderOption={option => <ListItem key={option.value} size={Size.Xs} wrapText={false} title={option.label}
            onClick={() => { onInsert(option.value); setOpen(false); }} />} />
      </Popover.Content>
    </Popover>
  </div>;
}

type TaskFlags = Pick<ActionConfig, 'important' | 'allowDeadlineChange' | 'waitForTask'>;

const taskFlagLabels = {
  important: 'Важная задача',
  allowDeadlineChange: 'Разрешить изменение крайнего срока',
  waitForTask: 'Ожидать завершения задачи',
} satisfies Record<keyof TaskFlags, string>;

export function TaskOptionCheckboxes({ flags, onChange }: { flags: TaskFlags; onChange: (patch: TaskFlags) => void }) {
  const id = useId();
  return (Object.keys(taskFlagLabels) as (keyof TaskFlags)[]).map(key => {
    const inputId = id + '-' + key;
    return <div className="bp-task-option" key={key}>
      <CheckBox id={inputId} size={Size.Xs} scaling={false} checked={!!flags[key]}
        onChange={event => onChange({ [key]: event.currentTarget.checked })} />
      <label htmlFor={inputId}><Text variant={TextVariant.B2}>{taskFlagLabels[key]}</Text></label>
    </div>;
  });
}

export function TaskSecondarySettings({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <Accordion position="end"
      title="Дополнительные параметры"
      titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium }}
      defaultOpen={open}
    >
      <div className="bp-stack bp-rule-fields">{children}</div>
    </Accordion>
  );
}

export function TaskTagsField({ funnelId, value = [], onChange }: {
  funnelId?: string;
  value?: string[];
  onChange: (tags: string[]) => void;
}) {
  const { state } = useHrm();
  const [draft, setDraft] = useState('');
  const rules = state.funnels.find(funnel => funnel.id === funnelId)?.automations ?? [];
  const savedTags = rules.flatMap(rule => rule.nodes.flatMap(({ config }) => [
    ...(config.tags ?? []),
    ...(config.actions ?? []).flatMap(action => action.tags ?? []),
    ...(config.groups ?? []).flatMap(group => group.actions.flatMap(action => action.tags ?? [])),
  ]));
  const selected = [...new Set(value)];
  const tags = [...new Set([...selected, ...savedTags.filter(tag => tag.trim())])];
  const nextTag = draft.trim();
  const canAdd = Boolean(nextTag) && !selected.includes(nextTag);
  function addTag() {
    if (!canAdd) return;
    onChange([...selected, nextTag]);
    setDraft('');
  }
  return <MultiTag size={Size.Sm} label="Теги" clearable value={selected}
    options={tags.map(tag => ({ value: tag, label: tag }))} onChange={onChange} maxHeight="available"
    placeholder="Выберите или добавьте тег">
    <OptionPopoverList className="bp-task-tags-list" options={tags} optionLabel={tag => tag} searchLabel="Поиск тегов"
      renderOption={tag => <ListItem key={tag} size={Size.Xs} wrapText={false} title={tag} checkbox selected={selected.includes(tag)}
        onClick={() => onChange(selected.includes(tag) ? selected.filter(item => item !== tag) : [...selected, tag])} />}
      footer={<div className="bp-task-tag-entry">
        <Input size={Size.Sm} label="Новый тег" value={draft} onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              addTag();
            }
          }} />
        <IconButton icon={Plus} type={Type.Flat} color={Color.Brand} size={Size.Sm}
          aria-label="Добавить тег" title="Добавить тег" disabled={!canAdd} onClick={addTag} />
      </div>} />
  </MultiTag>;
}

export function LeadProperties({ node, process, stages, fields, funnelId, onChange, onEntry }: {
  node: AutomationNode; process: Automation; stages: StageDefinition[]; fields: ProcessField[]; funnelId: string;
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
  const [triggerOpen, setTriggerOpen] = useState(() => Boolean(node.config.activation || (node.config.groups ?? []).some(group => group.condition?.children.length)));
  const [actionOpen, setActionOpen] = useState<Record<string, boolean>>({});
  const triggerOptions = [...(!isEntry ? [{ value: '', label: 'При входе по связи' }] : []), ...activationOptions.filter(option => isEntry || option.value !== 'lead-created')];
  function setTrigger(event: string) {
    if (event === activation?.event) return;
    patchConfig({ activation: event ? { event: event as NodeActivation['event'], ...(event === 'field-changed' ? { fieldCondition: { op: '' as const } } : {}) } : undefined });
  }
  function actionsVisible(group: LeadGroup) {
    return actionOpen[group.id] ?? group.actions.length > 0;
  }
  function removeActions(group: LeadGroup) {
    setActionOpen(current => ({ ...current, [group.id]: false }));
    patchGroup(group.id, { actions: [] });
  }
  function removeTrigger(group: LeadGroup) {
    setTriggerOpen(false);
    patchConfig({
      activation: undefined,
      groups: groups.map(item => item.id === group.id && item.condition ? { ...item, condition: { ...item.condition, children: [] } } : item),
    });
  }
  function addCondition(group: LeadGroup) {
    const condition = withChild(group.condition, emptyRule());
    const firstOnNode = !groups.some(item => item.condition?.children.length);
    if (!firstOnNode || activation || policy === 'wait') {
      patchGroup(group.id, { condition });
      return;
    }
    const nextGroups = groups.map(item => item.id === group.id ? { ...item, condition } : item);
    const elseConnected = process.edges.some(edge => edge.source === node.id && outputBranch(node, edge.branch) === 'default');
    if (elseConnected) {
      patchConfig({ groups: nextGroups });
      setConfirm({ kind: 'fallback' });
      return;
    }
    patchConfig({ groups: nextGroups, onNoMatch: 'wait', fallbackEnabled: false });
  }
  const primary = groups[0];
  function addConditionBlock() {
    if (!primary) return;
    setTriggerOpen(true);
    addCondition(primary);
  }
  function addActionBlock() {
    if (!primary) return;
    const visible = actionsVisible(primary);
    setActionOpen(current => ({ ...current, [primary.id]: true }));
    if (visible) patchGroup(primary.id, { actions: [...primary.actions, { id: crypto.randomUUID() }] });
  }
  return <div className="bp-stack bp-node-rules">
    <div className="bp-add-row" role="group" aria-label="Добавить блок">
      <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={addConditionBlock}>Условие</Button>
      <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={addActionBlock}>Действие</Button>
    </div>
    {groups.length > 1 && <EditorChoice label="Выполнение групп" value={node.config.groupMode ?? 'first'} options={[{ value: 'first', label: 'Первая подходящая' }, { value: 'all', label: 'Все подходящие' }]} onChange={groupMode => patchConfig({ groupMode: groupMode as 'first' | 'all' })} />}
    {groups.map((item, index) => {
      const title = item.title === 'Далее' ? `Группа ${index + 1}` : item.title;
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
            {triggerOpen ? (
            <Card size={Size.Sm} className="bp-rule-card">
              <div className="bp-rule-card-layout">
                <div className="bp-rule-card-heading">
                  <Text as="h3" variant={TextVariant.B1} weight={TextWeight.Semibold}>Условие (триггер)</Text>
                  <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Убрать триггер" onClick={(event) => { event.stopPropagation(); removeTrigger(item); }} />
                </div>
                <div className="bp-rule-card-body">
                  <Card size={Size.Xs} variant={CardVariant.Basic} className="bp-rule-row">
                    <div className="bp-rule-row-head">
                      <div className="bp-rule-row-badges">
                        <IconButton className="bp-rule-drag" icon={GripVertical} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Триггер" disabled />
                        <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Если</Label>
                      </div>
                      <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Сбросить триггер" onClick={(event) => { event.stopPropagation(); setTrigger(''); }} />
                    </div>
                    <div className="bp-rule-row-fields">
                      <EditorChoice size={Size.Sm} label="Событие" placeholder="Выбрать из списка" value={activation?.event ?? ''} options={triggerOptions} onChange={setTrigger} />
                      {activation?.event === 'field-changed' && <FieldActivationEditor activation={activation} fields={fields} funnelId={funnelId} onChange={patchActivation} />}
                      {activation?.event === 'stage-changed' && <>
                        <EditorChoice size={Size.Sm} label="Исходный этап" placeholder="Выбрать из списка" value={activation.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patchActivation({ fromStageId: fromStageId || undefined })} />
                        <EditorChoice size={Size.Sm} label="Целевой этап" placeholder="Выбрать из списка" value={activation.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patchActivation({ stageId: stageId || undefined })} />
                      </>}
                    </div>
                  </Card>
                  {item.condition && item.condition.children.length > 0 && (
                    <ConditionEditor appearance="cards" joinFromStart embedded group={item.condition} processFields={fields} stages={stages} onChange={condition => patchGroup(item.id, { condition })} />
                  )}
                  <div className="bp-rule-card-actions">
                    <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={(event) => { event.stopPropagation(); addCondition(item); }}>Условие</Button>
                  </div>
                </div>
              </div>
            </Card>
            ) : null}
            {actionsVisible(item) ? (
            <Card size={Size.Sm} className="bp-rule-card">
              <div className="bp-rule-card-layout">
                <div className="bp-rule-card-heading">
                  <Text as="h3" variant={TextVariant.B1} weight={TextWeight.Semibold}>Действие</Text>
                  <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Убрать действие" onClick={(event) => { event.stopPropagation(); removeActions(item); }} />
                </div>
                <div className="bp-rule-card-body">
                  {item.actions.length === 0 && (
                    <Card size={Size.Xs} variant={CardVariant.Basic} className="bp-rule-row">
                      <div className="bp-rule-row-head">
                        <div className="bp-rule-row-badges">
                          <IconButton className="bp-rule-drag" icon={GripVertical} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label="Действие" disabled />
                          <Label type={Type.Fill} color={Color.Brand} size={Size.Sm}>Действие</Label>
                        </div>
                      </div>
                      <div className="bp-rule-row-fields">
                        <LeadActionEditor presentation="card" funnelId={funnelId} action={{ id: `draft:${item.id}` }} stages={stages} fields={fields} onChange={next => patchGroup(item.id, { actions: [{ ...next, id: crypto.randomUUID() }] })} />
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
                        <Button iconOnly={X} type={Type.Ghost} color={Color.Secondary} size={Size.Sm} aria-label={`Удалить: Действие ${actionIndex + 1}`} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { actions: item.actions.filter(value => value.id !== action.id) }); }} />
                      </div>
                      <div className="bp-rule-row-fields">
                        <LeadActionEditor presentation="card" funnelId={funnelId} action={action} stages={stages} fields={fields} onChange={next => patchGroup(item.id, { actions: item.actions.map(value => value.id === action.id ? next : value) })} />
                      </div>
                    </Card>
                  ))}
                  <div className="bp-rule-card-actions">
                    <Button type={Type.Flat} color={Color.Brand} size={Size.Xs} iconLeft={Plus} onClick={(event) => { event.stopPropagation(); patchGroup(item.id, { actions: [...item.actions, { id: crypto.randomUUID() }] }); }}>Действие</Button>
                  </div>
                </div>
              </div>
            </Card>
            ) : null}
        </div>
      );
    })}
    {renameId && (
      <Modal
        open
        size={Size.Xs}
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
        size={Size.Xs}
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

export function LeadActionEditor({ action, stages, fields, funnelId, onChange, presentation = 'form' }: {
  action: ActionConfig; stages: StageDefinition[]; fields: ProcessField[]; funnelId?: string; onChange: (action: ActionConfig) => void; presentation?: 'form' | 'card';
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
    {action.action === 'stage-transition' && <>
      <EditorChoice size={fieldSize} label="Целевой этап" value={action.stageId ?? ''} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={stageId => patch({ stageId })} />
      {stages.some(stage => stage.id === action.stageId && stage.rejectionStage) &&
        <EditorTextArea size={fieldSize} label="Причина отказа" required maxLength={512} value={action.rejectionReason ?? ''}
          onChange={event => patch({ rejectionReason: event.target.value })} />}
    </>}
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
        <TaskOptionCheckboxes flags={action} onChange={patch} />
        <div className="lab-field-grid"><EditorNumber size={fieldSize} label="Плановые часы" min={0} value={Math.floor((action.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (action.plannedMinutes ?? 0) % 60 })} /><EditorNumber size={fieldSize} label="Минуты" min={0} max={59} value={(action.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((action.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
        <TaskTagsField funnelId={funnelId} value={action.tags} onChange={tags => patch({ tags })} />
      </TaskSecondarySettings>
    </>}
  </>;
}
