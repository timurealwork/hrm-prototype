'use client';
import { useRef, useState } from 'react';
import { ConditionEditor } from './condition-editor';
import { InsertFieldButton, LeadProperties, messageFieldChoices, TaskOptionCheckboxes, TaskSecondarySettings, TaskTagsField, taskSecondaryOpen } from './lead-properties';
import { availableTransferStages } from '@/lib/hrm/transfer';
import { outgoingTunnels } from '@/lib/hrm/tunnels';
import { AutomationProperties } from './automation-properties';
import { RuleHint } from './rule-section';

import { AccordionBlock, BlockVariant, Button, Card, CardVariant, Color, Modal, Size, TabsOverflow, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus, Trash2 } from 'lucide-react';
import { addNodePort, canAddPort, canRemovePort, portLabel, type PortDirection } from '@/lib/automation/ports';
import {
  actionOptions,
  eventOptions,
  fieldWaitModes,
  newGroup,
  operatorsForType,
  executionKind,
  ports,
  inputPorts,
  defaultOutputPorts,
  hasOutputBranches,
  waitDurationSeconds,
  type Automation,
  type AutomationNode,
  type BlockConfig,
  type ProcessField,
  type AutomationEdge,
} from '@/lib/automation/model';
import { FieldValueEditor, employeeOptions, DateTimeField } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, readableFieldLabel } from './editor-field';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { describeFieldValue, fieldWaitDescription } from '@/lib/automation/field-wait';
import { clearActionKindSelection, clearSetFieldSelection } from '@/lib/automation/workspace-ui';

const conditionHelp = 'Условие проверяет значение в момент выполнения. Если нужно дождаться решения в карточке, добавьте перед ним «Ожидать заполнения поля».';

function WaitDurationEditor({ config, onChange }: { config: BlockConfig; onChange: (seconds: number) => void }) {
  const duration = Math.max(0, Math.round(waitDurationSeconds(config) ?? 0));
  const amount = [Math.floor(duration / 3600), Math.floor(duration % 3600 / 60), duration % 60];
  const units = [3600, 60, 1];
  return <div className="bp-stack">
    {['Часы', 'Минуты', 'Секунды'].map((label, index) => <EditorNumber key={label} label={label}
      min={0} max={index === 0 ? undefined : 59} step={1} value={amount[index]}
      onChange={value => {
        const next = Math.max(0, Math.floor(value ?? 0));
        const normalized = index === 0 ? next : Math.min(59, next);
        onChange(duration + (normalized - amount[index]) * units[index]);
      }} />)}
  </div>;
}

export function NodeProperties({
  funnelId,
  node,
  process,
  stages,
  processFields,
  onChange,
  onCopy,
  onDelete,
  onPortsChange,
  onEntry,
  onSave,
}: {
  funnelId: string;
  node: AutomationNode;
  process: Automation;
  stages: StageDefinition[];
  processFields: ProcessField[];
  onChange: (node: AutomationNode) => void;
  onCopy: () => void;
  onDelete: () => void;
  onPortsChange?: (node: AutomationNode, edges: AutomationEdge[]) => void;
  onEntry?: () => void;
  onSave?: () => void;
}) {
  const { state } = useHrm();
  const [selectedSection, setSelectedSection] = useState<{ id: string; section: 'about' | 'settings' }>({ id: node.id, section: 'settings' });
  const savedTunnels = outgoingTunnels(state, funnelId);
  const config = node.config;
  const patch = (updates: Partial<BlockConfig>) => onChange({ ...node, config: { ...config, ...updates } });
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  const action = executionKind(node.kind) === 'action' ? config.action : undefined;
  const waitField = processFields.find(field => field.value === config.field);
  const setField = processFields.find(field => field.value === config.field);
  const showInputs = Boolean(onPortsChange) && (inputPorts(node).length > 0 || canAddPort(node, 'input'));
  const showOutputs = Boolean(onPortsChange) && (ports(node).length > 0 || canAddPort(node, 'output'));
  const showPorts = showInputs || showOutputs;
  const standaloneCopy = node.kind === 'task' || node.kind === 'notify';
  const showActionFields = node.kind === 'action'
    || action === 'set-field'
    || action === 'assign-owner'
    || node.kind === 'approval'
    || node.kind === 'stage-transition'
    || action === 'stage-transition'
    || ((action === 'task' || action === 'notify') && !standaloneCopy);
  const joinOptions = node.kind === 'parallel-split' ? process.nodes
    .filter(item => item.kind === 'parallel-join')
    .map(item => ({ value: item.id, label: item.title })) : [];
  const showSplitSettings = node.kind === 'parallel-split' && (joinOptions.length > 0 || !!config.joinId);
  const hasSettings = showActionFields || standaloneCopy || showSplitSettings
    || ['lead', 'field-changed', 'stage-changed', 'wait-field', 'parallel-join', 'automation', 'trigger', 'condition', 'switch', 'wait', 'end'].includes(node.kind);
  const section = !hasSettings ? 'about' : selectedSection.id === node.id ? selectedSection.section : 'settings';
  const settingsTabs = [
    { value: 'about' as const, label: 'Основное' },
    ...(hasSettings ? [{ value: 'settings' as const, label: 'Настройки' }] : []),
  ];
  const insertOptions = messageFieldChoices(processFields);
  const joinHelp = config.joinMode === 'or'
    ? 'Следующий шаг начнётся после первой ветки. Остальные запущенные задачи и действия продолжат выполняться. Поздние ветки не запустят продолжение повторно.'
    : 'Следующий шаг начнётся после завершения всех запущенных веток.';
  const waitDetail = `${config.fieldWaitMode === 'changed' ? 'Запоминаем значение при входе. Продолжаем после реального изменения, в том числе очистки.' : 'Если условие уже выполнено, продолжаем сразу; иначе ждём сохранения поля в карточке.'} Для решения HR соедините «Ожидание поля → Условие». Ожидание продолжит этот же запуск без отдельной задачи.`;

  const opened = useRef(node);
  if (opened.current.id !== node.id) opened.current = node;
  return (
    <div className="bp-stack bp-node-inspector">
      <TabsOverflow
        className="bp-node-tabs"
        size={Size.Sm}
        items={settingsTabs}
        value={section}
        onValueChange={value => setSelectedSection({ id: node.id, section: value })}
        moreLabel="Ещё"
      />
      {section === 'about' ? (
        <div className="bp-stack bp-rule-fields">
          <EditorInput size={Size.Sm} label="Название" value={node.title} onChange={event => onChange({ ...node, title: event.target.value })} />
          <EditorTextArea size={Size.Xs} label="Описание" value={node.description} onChange={event => onChange({ ...node, description: event.target.value })} />
        </div>
      ) : node.kind === 'lead' ? (
        <LeadProperties key={node.id} node={node} process={process} stages={stages} fields={processFields} funnelId={funnelId} onEntry={onEntry} onChange={(next, edges) => onPortsChange ? onPortsChange(next, edges) : onChange(next)} />
      ) : (
        <div className="bp-stack bp-node-rules">
          {node.kind === 'field-changed' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Поле события">
              <EditorChoice label="Поле события" value={config.field ?? ''} options={processFields} onChange={field => patch({ field })} />
            </section>
          )}
          {node.kind === 'stage-changed' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Смена этапа">
              <EditorChoice label="Исходный этап" value={config.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patch({ fromStageId: fromStageId || undefined })} />
              <EditorChoice label="Целевой этап" value={config.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patch({ stageId: stageId || undefined })} />
            </section>
          )}
          {node.kind === 'wait-field' && (
            <section className="bp-stack bp-sidebar-section" aria-label="Ожидание поля">
              <div className="bp-stack bp-rule-fields">
                <EditorChoice label="Поле ожидания" value={config.field ?? ''} options={processFields.filter(field => field.value !== 'stage').map(field => ({ value: field.value, label: `${readableFieldLabel(field)} · ${field.definition?.scope === 'candidate' ? 'Кандидат' : 'Текущее участие'}` }))} onChange={field => patch({ field, typedValue: undefined, ...(config.fieldWaitMode === 'equals' && !operatorsForType(processFields.find(item => item.value === field)?.type ?? 'text').includes('eq') ? { fieldWaitMode: 'filled' } : {}) })} />
                <EditorChoice label="Когда продолжить" value={config.fieldWaitMode ?? 'filled'} options={fieldWaitModes.filter(mode => mode.value !== 'equals' || !!waitField && operatorsForType(waitField.type).includes('eq'))} onChange={fieldWaitMode => patch({ fieldWaitMode: fieldWaitMode as BlockConfig['fieldWaitMode'] })} />
                {config.fieldWaitMode === 'equals' && waitField && <FieldValueEditor size={Size.Sm} key={waitField.value}
                  label="Ожидаемое значение"
                  state={state}
                  definition={{ ...(waitField.definition ?? { id: waitField.value, key: waitField.value, label: waitField.label, type: waitField.type === 'stage' ? 'text' : waitField.type, scope: 'lead', source: 'system', section: '' }), required: true }}
                  value={config.typedValue}
                  onChange={typedValue => patch({ typedValue })}
                />}
              </div>
              <Text as="p" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Secondary}>{fieldWaitDescription(config, waitField)}</Text>
              {config.fieldWaitMode === 'equals' && <Text as="p" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Secondary}>Ожидаемое значение: {describeFieldValue(waitField, config.typedValue)}</Text>}
              <AccordionBlock size={Size.Xs} variant={BlockVariant.Secondary} title="Как работает" titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium }}>
                <Text as="p" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Secondary}>{waitDetail}</Text>
              </AccordionBlock>
            </section>
          )}
          {node.kind === 'parallel-join' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Слияние">
              <div className="bp-row">
                <span className="bp-section-heading-label">
                  <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>Слияние</Text>
                  <RuleHint name="Слияние" text={joinHelp} />
                </span>
              </div>
              <EditorChoice label="Продолжить поток" value={config.joinMode ?? 'and'} options={[{ value: 'and', label: 'И · после всех ветвей' }, { value: 'or', label: 'ИЛИ · после первой ветви' }]} onChange={joinMode => patch({ joinMode: joinMode as 'and' | 'or' })} />
            </section>
          )}
          {standaloneCopy && (
            <section className="bp-stack bp-sidebar-section" aria-label={node.kind === 'task' ? 'Задача' : 'Уведомление'}>
              <div className="bp-stack bp-rule-fields">
                <EditorInput label={node.kind === 'task' ? 'Название задачи' : 'Заголовок уведомления'} value={config.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
                {node.kind === 'notify' ? (
                  <EditorSelect label="Получатель" value={config.recipient || null} options={[{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)]} onValueChange={recipient => patch({ recipient: recipient ?? '' })} />
                ) : (
                  <EditorSelect label="Исполнитель" value={config.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />
                )}
                <EditorTextArea label="Текст действия" value={config.message ?? ''} onChange={(event) => patch({ message: event.target.value })} />
                <InsertFieldButton options={insertOptions} onInsert={field => patch({ message: (config.message ?? '') + `{{${field}}}` })} />
                {node.kind === 'task' && <DateTimeField size={Size.Sm} label="Крайний срок" value={config.deadline} onChange={deadline => patch({ deadline: deadline || undefined })} />}
              </div>
              {node.kind === 'task' && (
                <TaskSecondarySettings open={taskSecondaryOpen(config)}>
                  <EditorSelect label="Постановщик" value={config.creator || null} options={employeeOptions(state)} onValueChange={creator => patch({ creator: creator ?? '' })} />
                  <DateTimeField size={Size.Sm} label="Начало" value={config.startsAt} onChange={startsAt => patch({ startsAt: startsAt || undefined })} />
                  <DateTimeField size={Size.Sm} label="Окончание" value={config.endsAt} onChange={endsAt => patch({ endsAt: endsAt || undefined })} />
                  <TaskOptionCheckboxes flags={config} onChange={patch} />
                  <div className="lab-field-grid"><EditorNumber label="Плановые часы" min={0} value={Math.floor((config.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (config.plannedMinutes ?? 0) % 60 })} /><EditorNumber label="Минуты" min={0} max={59} value={(config.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((config.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
                  <TaskTagsField funnelId={funnelId} value={config.tags} onChange={tags => patch({ tags })} />
                </TaskSecondarySettings>
              )}
            </section>
          )}
          {node.kind === 'automation' && (
            <AutomationProperties
              funnelId={funnelId}
              config={config}
              stages={stages}
              fields={processFields}
              onChange={(next) => onChange({ ...node, config: next })}
            />
          )}
          {node.kind === 'trigger' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Триггер">
              <EditorChoice
                label="Событие запуска"
                value={config.event ?? ''}
                options={eventOptions}
                onChange={(event) => patch({ event: event as BlockConfig['event'] })}
              />
              {['field-changed', 'field-filled'].includes(config.event ?? '') && (
                <EditorChoice
                  label="Поле события"
                  value={config.field ?? ''}
                  options={processFields}
                  onChange={(field) => patch({ field })}
                />
              )}
              {config.event === 'time' && (
                <DateTimeField
                  size={Size.Sm}
                  label="Дата и время запуска"
                  value={config.scheduledAt}
                  onChange={(scheduledAt) => patch({ scheduledAt: scheduledAt || undefined })}
                />
              )}
            </section>
          )}
          {showActionFields && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Параметры действия">
              {node.kind === 'action' && (
                <EditorChoice
                  label="Действие"
                  value={config.action ?? ''}
                  options={actionOptions}
                  onChange={(next) => patch(clearActionKindSelection(next as NonNullable<BlockConfig['action']>))}
                />
              )}
              {action === 'set-field' && (
                <>
                  <EditorChoice
                    label="Поле"
                    value={config.field ?? ''}
                    options={processFields}
                    onChange={(field) => patch(clearSetFieldSelection(field))}
                  />
                  {config.field === 'stage' ? (<>
                    <EditorChoice
                      label="Значение этапа"
                      value={config.value ?? ''}
                      options={stageOptions}
                      onChange={(value) => patch({ value })}
                    />
                    {stages.some(stage => stage.id === config.value && stage.rejectionStage) &&
                      <EditorTextArea label="Причина отказа" required maxLength={512} value={config.rejectionReason ?? ''}
                        onChange={event => patch({ rejectionReason: event.target.value })} />}
                  </>) : setField ? (
                    <FieldValueEditor size={Size.Sm} label="Новое значение"
                      state={state}
                      definition={{ ...(setField.definition ?? { id: config.field ?? '', key: config.field ?? '', label: 'Значение', type: config.field === 'age' ? 'number' : 'text', scope: 'lead', source: 'system', section: '' }), required: false }}
                      value={config.typedValue !== undefined ? config.typedValue : config.value ?? null}
                      onChange={value => patch({ typedValue: value, value: value == null ? '' : String(value) })}
                    />
                  ) : null}
                </>
              )}
              {(action === 'assign-owner' || node.kind === 'approval') && (
                <EditorSelect
                  label={node.kind === 'approval' ? 'Согласующий HR' : 'Ответственный HR'}
                  value={config.owner || null}
                  options={employeeOptions(state)}
                  onValueChange={owner => patch({ owner: owner ?? '' })}
                />
              )}
              {(((action === 'task' || action === 'notify') && !standaloneCopy) || node.kind === 'approval') && (
                <EditorTextArea
                  label={node.kind === 'approval' ? 'Запрос на согласование' : 'Текст действия'}
                  value={config.message ?? ''}
                  onChange={(event) => patch({ message: event.target.value })}
                />
              )}
              {(node.kind === 'stage-transition' || action === 'stage-transition') && (<>
                <EditorChoice
                  label="Целевой этап"
                  value={config.stageId ?? ''}
                  options={stageOptions}
                  onChange={(stageId) => patch({ stageId })}
                />
                {stages.some(stage => stage.id === config.stageId && stage.rejectionStage) &&
                  <EditorTextArea label="Причина отказа" required maxLength={512} value={config.rejectionReason ?? ''}
                    onChange={event => patch({ rejectionReason: event.target.value })} />}
              </>)}
            </section>
          )}
          {node.kind === 'condition' && (
            <section className="bp-stack bp-sidebar-section" aria-label="Условие">
              <div className="bp-row">
                <span className="bp-section-heading-label">
                  <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>Условие</Text>
                  <RuleHint name="Условие" text={conditionHelp} />
                </span>
              </div>
              <ConditionEditor appearance="cards" group={config.condition!} processFields={processFields} stages={stages} onChange={(condition) => patch({ condition })} />
            </section>
          )}
          {node.kind === 'switch' && (
            <section className="bp-stack bp-sidebar-section" aria-label="Варианты">
              <EditorChoice
                label="Поле выбора"
                value={config.field ?? ''}
                options={processFields}
                onChange={(field) => patch({ field })}
              />
              <div className="bp-row bp-section-title">
                <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>Варианты</Text>
                <Button
                  size={Size.Xs}
                  type={Type.Ghost}
                  color={Color.Secondary}
                  iconLeft={Plus}
                  onClick={() =>
                    patch({
                      cases: [...(config.cases ?? []), { id: crypto.randomUUID(), title: 'Вариант', value: '' }],
                    })
                  }
                >
                  Добавить вариант
                </Button>
              </div>
              {config.cases?.map((item, index) => (
                <Card key={item.id} size={Size.Xs} variant={CardVariant.Secondary} className="bp-port-card">
                  <Card.Header>
                    <Card.HeaderText>
                      <Card.Title as="h4" variant={TextVariant.B3} weight={TextWeight.Medium} color={TextColor.Basic} shade={TextShade.Secondary}>{item.title.trim() || `Вариант ${index + 1}`}</Card.Title>
                    </Card.HeaderText>
                    <Card.Actions>
                      <Button
                        iconOnly={Trash2}
                        size={Size.Sm}
                        type={Type.Ghost}
                        color={Color.Danger}
                        aria-label={`Удалить вариант ${index + 1}`}
                        title={`Удалить вариант ${index + 1}`}
                        onClick={() => patch({ cases: config.cases!.filter((other) => other.id !== item.id) })}
                      />
                    </Card.Actions>
                  </Card.Header>
                  <Card.Content className="bp-stack bp-rule-fields">
                    <EditorInput
                      size={Size.Sm}
                      label="Название выхода"
                      value={item.title}
                      onChange={(event) =>
                        patch({
                          cases: config.cases!.map((other) =>
                            other.id === item.id ? { ...item, title: event.target.value } : other,
                          ),
                        })
                      }
                    />
                    <EditorInput
                      size={Size.Sm}
                      label="Значение поля"
                      value={item.value}
                      onChange={(event) =>
                        patch({
                          cases: config.cases!.map((other) =>
                            other.id === item.id ? { ...item, value: event.target.value } : other,
                          ),
                        })
                      }
                    />
                  </Card.Content>
                </Card>
              ))}
            </section>
          )}
          {node.kind === 'wait' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Ожидание">
              <EditorChoice
                label="Ожидать"
                value={config.waitMode ?? 'duration'}
                options={[
                  { value: 'duration', label: 'Через время' },
                  { value: 'date', label: 'До даты' },
                  { value: 'condition', label: 'До выполнения условия' },
                  ...(config.waitMode === 'event' ? [{ value: 'event', label: 'Событие (сохранённая схема)' }] : []),
                ]}
                onChange={(mode) => patch({ waitMode: mode as BlockConfig['waitMode'], ...(mode === 'condition' && !config.condition ? { condition: newGroup() } : {}) })}
              />
              {config.waitMode === 'date' ? <DateTimeField size={Size.Sm} label="Продолжить в" withSeconds value={config.scheduledAt} onChange={scheduledAt => patch({ scheduledAt })} /> : config.waitMode === 'condition' ? <ConditionEditor appearance="cards" group={config.condition ?? newGroup()} processFields={processFields} stages={stages} onChange={condition => patch({ condition })} /> : config.waitMode === 'event' ? (
                <EditorChoice
                  label="Событие"
                  value={config.event ?? ''}
                  options={eventOptions}
                  onChange={(event) => patch({ event: event as BlockConfig['event'] })}
                />
              ) : (
                <WaitDurationEditor config={config} onChange={durationSeconds => patch({ durationSeconds, minutes: undefined })} />
              )}
            </section>
          )}
          {node.kind === 'end' && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Завершение">
              <EditorChoice label="После завершения" value={config.finishMode ?? 'end'} options={[{ value: 'end', label: 'Завершить процесс' }, { value: 'funnel', label: 'Передать в другую воронку' }, { value: 'process', label: 'Передать в другой процесс' }]} onChange={finishMode => patch({ finishMode: finishMode as BlockConfig['finishMode'], targetFunnelId: undefined, targetStageId: undefined, targetProcessId: undefined })} />
              {config.finishMode === 'funnel' && <>
                {!!savedTunnels.length && <EditorChoice label="Сохранённый туннель" value={savedTunnels.find(tunnel => tunnel.targetFunnelId === config.targetFunnelId && tunnel.targetStageId === config.targetStageId)?.id ?? ''}
                  options={savedTunnels.map(tunnel => {
                    const target = state.funnels.find(funnel => funnel.id === tunnel.targetFunnelId);
                    const source = state.funnels.find(funnel => funnel.id === funnelId)?.stages.find(stage => stage.id === tunnel.sourceStageId);
                    return { value: tunnel.id, label: `${source?.title ?? 'Этап удалён'} → ${target?.title ?? 'Воронка недоступна'} / ${target?.stages.find(stage => stage.id === tunnel.targetStageId)?.title ?? 'Этап удалён'}` };
                  })} onChange={id => {
                    const tunnel = savedTunnels.find(item => item.id === id);
                    if (tunnel) patch({ targetFunnelId: tunnel.targetFunnelId, targetStageId: tunnel.targetStageId });
                  }} />}
                <EditorChoice label="Целевая воронка" value={config.targetFunnelId ?? ''} options={state.funnels.filter(funnel => !funnel.archived && !funnel.draft && funnel.canReceive !== false && funnel.id !== funnelId).map(funnel => ({ value: funnel.id, label: funnel.title }))} onChange={targetFunnelId => patch({ targetFunnelId, targetStageId: undefined })} />
                <EditorChoice label="Стартовый этап" disabled={!config.targetFunnelId} value={config.targetStageId ?? ''} options={state.funnels.filter(funnel => funnel.id === config.targetFunnelId).flatMap(funnel => availableTransferStages(funnel).map(stage => ({ value: stage.id, label: stage.title })))} onChange={targetStageId => patch({ targetStageId })} />
              </>}
              {config.finishMode === 'process' && <EditorChoice label="Целевой процесс" value={config.targetProcessId ?? ''} options={state.funnels.find(funnel => funnel.id === funnelId)?.automations?.filter(item => item.id !== process.id && item.published).map(item => ({ value: item.id, label: item.name })) ?? []} onChange={targetProcessId => patch({ targetProcessId })} />}
            </section>
          )}
          {showSplitSettings && (
            <section className="bp-stack bp-sidebar-section bp-rule-fields" aria-label="Параллельные ветки">
              <EditorChoice
                label="Объединить ветки в блоке"
                value={config.joinId ?? ''}
                options={joinOptions}
                onChange={(joinId) => patch({ joinId })}
              />
            </section>
          )}
        </div>
      )}
      <div className="bp-node-inspector-footer">
        <Button type={Type.Flat} color={Color.Secondary} size={Size.Sm} onClick={() => onChange(opened.current)}>Отмена</Button>
        <Button type={Type.Fill} color={Color.Brand} size={Size.Sm} onClick={onSave}>Сохранить</Button>
      </div>
    </div>
  );
}

function PortEditor({ node, process, direction, onChange }: { node: AutomationNode; process: Automation; direction: PortDirection; onChange: (node: AutomationNode, edges: AutomationEdge[]) => void }) {
  const [removing, setRemoving] = useState<string | null>(null);
  const output = direction === 'output'; const key = output ? 'outputs' : 'inputs'; const list = output ? ports(node) : inputPorts(node);
  const connected = (id: string) => process.edges.filter(edge => output ? edge.source === node.id && edge.branch === id : edge.target === node.id && (edge.targetPort ?? 'input') === id);
  function remove(id: string) { onChange({ ...node, [key]: list.filter(port => port.id !== id) }, process.edges.filter(edge => !connected(id).some(link => link.id === edge.id))); setRemoving(null); }
  const addLabel = output ? 'Добавить выход' : 'Добавить вход';
  const allowAdd = canAddPort(node, direction);
  return <div className="bp-stack bp-sidebar-section" data-port-editor={direction}>
    <div className={allowAdd ? 'bp-row bp-section-title' : 'bp-row'}>
      <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>{output ? 'Выходы' : 'Входы'}</Text>
      {allowAdd && <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} aria-label={addLabel} title={addLabel} onClick={() => onChange(addNodePort(node, direction), process.edges)}>{addLabel}</Button>}
    </div>
    {list.map((port, index) => {
      const heading = portLabel(direction, index);
      const removeLabel = `Удалить ${heading}${port.title.trim() ? `: ${port.title.trim()}` : ''}`;
      return <Card key={port.id} size={Size.Xs} variant={CardVariant.Secondary} className="bp-port-card">
        <Card.Header>
          <Card.HeaderText>
            <Card.Title as="h4" variant={TextVariant.B3} weight={TextWeight.Medium} color={TextColor.Basic} shade={TextShade.Secondary}>{heading}</Card.Title>
          </Card.HeaderText>
          <Card.Actions>
            <Button
              iconOnly={Trash2}
              size={Size.Sm}
              type={Type.Ghost}
              color={Color.Danger}
              aria-label={removeLabel}
              title={removeLabel}
              disabled={!canRemovePort(node, direction, port.id)}
              onClick={() => connected(port.id).length ? setRemoving(port.id) : remove(port.id)}
            />
          </Card.Actions>
        </Card.Header>
        <Card.Content className="bp-stack bp-rule-fields">
          <EditorInput size={Size.Sm} label="Название порта" value={port.title} onChange={event => onChange({ ...node, [key]: list.map(item => item.id === port.id ? { ...item, title: event.target.value } : item) }, process.edges)} />
          {output && hasOutputBranches(node) && port.branch !== undefined && <EditorChoice size={Size.Sm} label="Результат ветки" value={port.branch} options={defaultOutputPorts(node).map(branch => ({ value: branch.id, label: branch.title }))} onChange={branch => onChange({ ...node, outputs: list.map(item => item.id === port.id ? { ...item, branch } : item) }, process.edges)} />}
        </Card.Content>
      </Card>;
    })}
    {removing && <Modal open size={Size.Xs} title="Удалить подключённый порт?" subtitle={list.find(port => port.id === removing)?.title || portLabel(direction, list.findIndex(port => port.id === removing))} onOpenChange={open => { if (!open) setRemoving(null); }} bottomSlot={<div className="bp-modal-footer"><Button size={Size.Sm} type={Type.Flat} onClick={() => setRemoving(null)}>Отмена</Button><Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={() => remove(removing)}>Удалить порт и связи</Button></div>}><Text>Будут удалены связи: {connected(removing).length}. Проверьте схему перед публикацией.</Text></Modal>}
  </div>;
}
