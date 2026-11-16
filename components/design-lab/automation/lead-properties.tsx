'use client';
import { AccordionBlock, Block, BlockVariant, Button, ButtonDrop, CheckBox, Color, Input, Modal, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { actionOptions, entryNodes, newGroup, newLeadGroup, outputBranch, ports, type ActionConfig, type Automation, type AutomationEdge, type AutomationNode, type LeadGroup, type NodeActivation, type Operator, type ProcessField } from '@/lib/automation/model';
import { activationOptions } from '@/lib/automation/standard-node';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { DateTimeField, employeeOptions, FieldValueEditor } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, fieldChoices, readableFieldLabel } from './editor-field';
import { ConditionEditor } from './condition-editor';
import { RuleHint, RuleSection, ruleSectionStartsOpen } from './rule-section';

const actionHelp = 'Выполняется после условий группы, сверху вниз.';
const noMatchHelp = 'Продолжить по «Иначе»: после проверки всех групп поток переходит на этот выход. Ждать выполнения условий: условия перепроверяются при изменении данных, отдельная задача не создаётся. Если у выхода «Иначе» есть связи, переключение на ожидание запрашивает подтверждение и удаляет их.';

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

function SectionHeading({ title, hint, action, nested = false }: { title: string; hint?: string; action?: ReactNode; nested?: boolean }) {
  return (
    <div className={action ? 'bp-row bp-section-title' : 'bp-row'}>
      <span className="bp-section-heading-label">
        <Text as={nested ? 'h4' : 'h3'} variant={nested ? TextVariant.B3 : TextVariant.B2} weight={TextWeight.Medium}>{title}</Text>
        {hint ? <RuleHint name={title} text={hint} /> : null}
      </span>
      {action}
    </div>
  );
}

function actionSummary(action: ActionConfig, stages: StageDefinition[], fields: ProcessField[]) {
  const typeLabel = actionOptions.find((option) => option.value === action.action)?.label;
  if (!typeLabel) return undefined;
  const selected = fields.find((item) => item.value === action.field);
  if (selected) return `${typeLabel} · ${readableFieldLabel(selected)}`;
  const stage = stages.find((item) => item.id === action.stageId);
  if (stage) return `${typeLabel} · ${stage.title}`;
  return typeLabel;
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
  const triggerHelp = [
    isEntry
      ? 'Точка запуска. Входящие связи не используются.'
      : 'Нода выполняет правила при входе по связи или когда наступает выбранное событие.',
    activation?.event === 'field-changed'
      ? activation.fieldMode === 'filled'
        ? 'Заполненное поле пропускает поток сразу. «Нет» и 0 — заполненные значения.'
        : isEntry
          ? 'Запуск при фактическом изменении значения. Повторное сохранение не запускает процесс.'
          : 'Ждём изменения значения после входа на ноду, включая очистку поля.'
      : '',
  ].filter(Boolean).join(' ');
  return <div className="bp-stack bp-node-rules">
    <section className="bp-stack bp-sidebar-section" aria-label="Триггер">
      <SectionHeading title="Триггер" hint={triggerHelp} />
      <EditorChoice label="Событие" value={activation?.event ?? ''}
        options={[...(!isEntry ? [{ value: '', label: 'При входе по связи' }] : []), ...activationOptions.filter(option => isEntry || option.value !== 'lead-created')]}
        onChange={event => patchConfig({ activation: event ? { event: event as NodeActivation['event'], ...(event === 'field-changed' ? { fieldMode: 'filled' as const } : {}) } : undefined })} />
      {activation?.event === 'field-changed' && <>
        <EditorChoice label="Поле триггера" value={activation.field ?? ''} options={fieldChoices(fields.filter(field => field.value !== 'stage'))} onChange={field => patchActivation({ field })} />
        <EditorChoice label="Режим проверки" value={activation.fieldMode ?? 'changed'} options={[{ value: 'filled', label: 'Поле заполнено' }, { value: 'changed', label: 'Ждать следующего изменения' }]} onChange={fieldMode => patchActivation({ fieldMode: fieldMode as 'filled' | 'changed' })} />
      </>}
      {activation?.event === 'stage-changed' && <>
        <EditorChoice label="Исходный этап" value={activation.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patchActivation({ fromStageId: fromStageId || undefined })} />
        <EditorChoice label="Целевой этап" value={activation.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patchActivation({ stageId: stageId || undefined })} />
      </>}
      {!isEntry && activation && onEntry && <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} disabled={process.edges.some(edge => edge.target === node.id)} onClick={onEntry}>Сделать точкой запуска</Button>}
    </section>
    {groups.length > 1 && <EditorChoice label="Выполнение групп" value={node.config.groupMode ?? 'first'} options={[{ value: 'first', label: 'Первая подходящая' }, { value: 'all', label: 'Все подходящие' }]} onChange={groupMode => patchConfig({ groupMode: groupMode as 'first' | 'all' })} />}
    {groups.map((item, index) => {
      const title = item.title === 'Далее' ? `Группа ${index + 1}` : item.title;
      const hasConditions = !!item.condition?.children.length;
      return (
        <AccordionBlock
          key={item.id}
          className="bp-rule-group bp-rule-accordion"
          title={title}
          titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium, className: 'bp-accordion-title' }}
          size={Size.Xs}
          variant={BlockVariant.Secondary}
          defaultOpen={item.id === openSeedId}
          headSlot={
            <div className="bp-accordion-actions">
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
                  { value: 'remove', label: 'Удалить группу', disabled: groups.length === 1, onClick: () => setConfirm({ kind: 'group', groupId: item.id }) },
                ]}
              />
            </div>
          }
        >
          <div className="bp-stack bp-node-rules">
            <Block size={Size.Xs} variant={BlockVariant.Basic} className="bp-stack bp-sidebar-section">
              <SectionHeading
                nested
                title="Условия"
                hint="Без условий группа выполняется при срабатывании ноды."
                action={hasConditions ? undefined : (
                  <Button type={Type.Ghost} color={Color.Secondary} size={Size.Xs} iconLeft={Plus} onClick={() => patchGroup(item.id, { condition: { ...newGroup(), children: [{ id: crypto.randomUUID(), type: 'rule', field: '', operator: '' as Operator, value: '' }] } })}>Добавить условие</Button>
                )}
              />
              {hasConditions && item.condition && (
                <ConditionEditor embedded group={item.condition} processFields={fields} stages={stages} onChange={condition => patchGroup(item.id, { condition })} />
              )}
            </Block>
            <section className="bp-stack bp-sidebar-section" aria-label="Действия">
              <SectionHeading
                nested
                title="Действия"
                hint="Выполняются после условий, сверху вниз."
                action={(
                  <Button type={Type.Ghost} color={Color.Secondary} size={Size.Xs} iconLeft={Plus} onClick={() => patchGroup(item.id, { actions: [...item.actions, { id: crypto.randomUUID() }] })}>Добавить действие</Button>
                )}
              />
              {item.actions.map((action, actionIndex) => {
                const configured = Boolean(action.action);
                return (
                  <RuleSection
                    key={action.id}
                    label="Действие"
                    itemNumber={actionIndex + 1}
                    summary={actionSummary(action, stages, fields)}
                    description={actionHelp}
                    configured={configured}
                    defaultOpen={ruleSectionStartsOpen(configured, actionIndex, item.actions.length)}
                    tone="action"
                    dragKey={`actions:${item.id}`}
                    index={actionIndex}
                    onDropIndex={from => moveAction(item.id, from, actionIndex)}
                    first={actionIndex === 0}
                    last={actionIndex === item.actions.length - 1}
                    onUp={item.actions.length > 1 ? () => moveAction(item.id, actionIndex, actionIndex - 1) : undefined}
                    onDown={item.actions.length > 1 ? () => moveAction(item.id, actionIndex, actionIndex + 1) : undefined}
                    onRemove={() => patchGroup(item.id, { actions: item.actions.filter(value => value.id !== action.id) })}
                  >
                    <LeadActionEditor action={action} stages={stages} fields={fields} onChange={next => patchGroup(item.id, { actions: item.actions.map(value => value.id === action.id ? next : value) })} />
                  </RuleSection>
                );
              })}
            </section>
            <EditorChoice label="Выход группы" value={item.outputPortId ?? item.outputId} options={ports(node).filter(port => outputBranch(node, port.id) !== 'default').map(port => ({ value: port.id, label: port.id === item.outputId && item.title === 'Далее' ? 'Далее' : port.title }))} onChange={outputPortId => patchGroup(item.id, { outputPortId })} />
          </div>
        </AccordionBlock>
      );
    })}
    <Button type={Type.Ghost} color={Color.Secondary} size={Size.Xs} iconLeft={Plus} onClick={() => {
      const next = { ...newLeadGroup(), title: `Группа ${groups.length + 1}` };
      updateGroups([...groups, next]);
      setOpenSeedId(next.id);
    }}>Добавить группу</Button>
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

export function LeadActionEditor({ action, stages, fields, onChange }: { action: ActionConfig; stages: StageDefinition[]; fields: ProcessField[]; onChange: (action: ActionConfig) => void }) {
  const { state } = useHrm();
  const patch = (next: Partial<ActionConfig>) => onChange({ ...action, ...next });
  const employees = [{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)];
  const field = fields.find(item => item.value === action.field);
  const insertOptions = messageFieldChoices(fields);
  return <>
    <EditorChoice label="Тип действия" placeholder="Выберите тип действия" value={action.action ?? ''} options={actionOptions} onChange={kind => onChange({ id: action.id, action: kind as ActionConfig['action'], ...(kind === 'task' ? { waitForTask: true, owner: '{{owner}}', creator: '{{owner}}' } : kind === 'notify' ? { recipient: '{{owner}}' } : {}) })} />
    {action.action === 'assign-owner' && <EditorSelect label="Ответственный" value={action.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />}
    {action.action === 'set-field' && <>
      <EditorChoice label="Поле" value={action.field ?? ''} options={fieldChoices(fields.filter(item => item.value !== 'stage'))} onChange={field => patch({ field, typedValue: undefined, value: '' })} />
      {field && <FieldValueEditor size={Size.Sm} key={field.value} label="Новое значение" state={state} definition={{ ...(field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type, scope: 'lead', source: 'system', section: '' }), required: false }} value={action.typedValue ?? action.value} onChange={typedValue => patch({ typedValue })} />}
    </>}
    {action.action === 'stage-transition' && <EditorChoice label="Целевой этап" value={action.stageId ?? ''} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={stageId => patch({ stageId })} />}
    {action.action === 'notify' && <>
      <EditorInput label="Заголовок уведомления" value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      <EditorSelect label="Получатель в HRM" value={action.recipient || null} options={employees} onValueChange={recipient => patch({ recipient: recipient ?? '' })} />
      <EditorTextArea label="Текст уведомления" value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <InsertFieldButton options={insertOptions} onInsert={key => patch({ message: (action.message ?? '') + `{{${key}}}` })} />
    </>}
    {action.action === 'task' && <>
      <EditorInput label="Название задачи" value={action.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
      <EditorSelect label="Исполнитель" value={action.owner || null} options={employees} onValueChange={owner => patch({ owner: owner ?? '' })} />
      <EditorTextArea label="Описание задачи" value={action.message ?? ''} onChange={event => patch({ message: event.target.value })} />
      <InsertFieldButton options={insertOptions} onInsert={key => patch({ message: (action.message ?? '') + `{{${key}}}` })} />
      <DateTimeField size={Size.Sm} label="Крайний срок" value={action.deadline} onChange={deadline => patch({ deadline })} />
      <TaskSecondarySettings open={taskSecondaryOpen(action)}>
        <EditorSelect label="Постановщик" value={action.creator || null} options={employees} onValueChange={creator => patch({ creator: creator ?? '' })} />
        <DateTimeField size={Size.Sm} label="Начало" value={action.startsAt} onChange={startsAt => patch({ startsAt })} />
        <DateTimeField size={Size.Sm} label="Окончание" value={action.endsAt} onChange={endsAt => patch({ endsAt })} />
        <CheckBox label="Важная задача" checked={!!action.important} onChange={event => patch({ important: event.target.checked })} />
        <CheckBox label="Разрешить изменение крайнего срока" checked={!!action.allowDeadlineChange} onChange={event => patch({ allowDeadlineChange: event.target.checked })} />
        <CheckBox label="Ожидать завершения задачи" checked={!!action.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
        <div className="lab-field-grid"><EditorNumber label="Плановые часы" min={0} value={Math.floor((action.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (action.plannedMinutes ?? 0) % 60 })} /><EditorNumber label="Минуты" min={0} max={59} value={(action.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((action.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
        <EditorInput label="Теги через запятую" value={(action.tags ?? []).join(', ')} onChange={event => patch({ tags: event.target.value.split(',').map(tag => tag.trim()).filter(Boolean) })} />
      </TaskSecondarySettings>
    </>}
  </>;
}
