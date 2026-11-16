'use client';
import { useState } from 'react';
import { ConditionEditor } from './condition-editor';
import { LeadProperties } from './lead-properties';
import { availableTransferStages } from '@/lib/hrm/transfer';
import { outgoingTunnels } from '@/lib/hrm/tunnels';
import { AutomationProperties } from './automation-properties';

import { Button, Card, CardVariant, CheckBox, Color, Modal, Segmented, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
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
  type Automation,
  type AutomationNode,
  type BlockConfig,
  type ProcessField,
  type AutomationEdge,
} from '@/lib/automation/model';
import { FieldValueEditor, employeeOptions, DateTimeField } from '../field-value-editor';
import { EditorChoice, EditorInput, EditorNumber, EditorSelect, EditorTextArea, fieldChoices, readableFieldLabel } from './editor-field';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { describeFieldValue, fieldWaitDescription } from '@/lib/automation/field-wait';
import { clearActionKindSelection, clearSetFieldSelection } from '@/lib/automation/workspace-ui';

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
}) {
  const { state } = useHrm();
  const [section, setSection] = useState<'rules' | 'ports'>('rules');
  const savedTunnels = outgoingTunnels(state, funnelId);
  const config = node.config;
  const patch = (updates: Partial<BlockConfig>) => onChange({ ...node, config: { ...config, ...updates } });
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  const action = executionKind(node.kind) === 'action' ? config.action : undefined;
  const waitField = processFields.find(field => field.value === config.field);
  if (node.kind === 'lead') return <div className="bp-stack bp-properties">
    <EditorInput size={Size.Sm} label="Название ноды" value={node.title} onChange={event => onChange({ ...node, title: event.target.value })} />
    <Segmented size={Size.Sm} value={section} onChange={value => setSection(value as 'rules' | 'ports')} options={[{ value: 'rules', label: 'Правила' }, { value: 'ports', label: 'Входы и выходы' }]} />
    {section === 'rules'
      ? <LeadProperties key={node.id} node={node} process={process} stages={stages} fields={processFields} onEntry={onEntry} onChange={(next, edges) => onPortsChange ? onPortsChange(next, edges) : onChange(next)} />
      : <div className="bp-stack"><Text variant="b3" className="bp-rule-hint">Стабильные порты связывают ноды на холсте. Удаление подключённого порта требует подтверждения.</Text>{onPortsChange && <>
        {inputPorts(node).length ? <PortEditor key={`${node.id}:input`} direction="input" node={node} process={process} onChange={onPortsChange} /> : <Text>Точка запуска не имеет входов.</Text>}
        <PortEditor key={`${node.id}:output`} direction="output" node={node} process={process} onChange={onPortsChange} />
      </>}</div>}
  </div>;
  return (
    <div className="bp-stack">
      <EditorInput label="Название ноды" value={node.title} onChange={event => onChange({ ...node, title: event.target.value })} />
      {node.kind === 'field-changed' && <EditorChoice label="Поле события" value={config.field ?? ''} options={processFields} onChange={field => patch({ field })} />}
      {node.kind === 'stage-changed' && <><EditorChoice label="Исходный этап" value={config.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patch({ fromStageId: fromStageId || undefined })} /><EditorChoice label="Целевой этап" value={config.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patch({ stageId: stageId || undefined })} /></>}
      {node.kind === 'wait-field' && <>
        <EditorChoice label="Поле ожидания" value={config.field ?? ''} options={processFields.filter(field => field.value !== 'stage').map(field => ({ value: field.value, label: `${readableFieldLabel(field)} · ${field.definition?.scope === 'candidate' ? 'Кандидат' : 'Текущее участие'}` }))} onChange={field => patch({ field, typedValue: undefined, ...(config.fieldWaitMode === 'equals' && !operatorsForType(processFields.find(item => item.value === field)?.type ?? 'text').includes('eq') ? { fieldWaitMode: 'filled' } : {}) })} />
        <EditorChoice label="Когда продолжить" value={config.fieldWaitMode ?? 'filled'} options={fieldWaitModes.filter(mode => mode.value !== 'equals' || !!waitField && operatorsForType(waitField.type).includes('eq'))} onChange={fieldWaitMode => patch({ fieldWaitMode: fieldWaitMode as BlockConfig['fieldWaitMode'] })} />
        {config.fieldWaitMode === 'equals' && waitField && <FieldValueEditor size={Size.Sm} key={waitField.value}
          label="Ожидаемое значение"
          state={state}
          definition={{ ...(waitField.definition ?? { id: waitField.value, key: waitField.value, label: waitField.label, type: waitField.type === 'stage' ? 'text' : waitField.type, scope: 'lead', source: 'system', section: '' }), required: true }}
          value={config.typedValue}
          onChange={typedValue => patch({ typedValue })}
        />}
        <Text variant="c2">{fieldWaitDescription(config, waitField)}. {config.fieldWaitMode === 'changed' ? 'Запоминаем значение при входе. Продолжаем после реального изменения, в том числе очистки.' : 'Если условие уже выполнено, продолжаем сразу; иначе ждём сохранения поля в карточке.'}</Text>
        {config.fieldWaitMode === 'equals' && <Text variant="c2">Ожидаемое значение: {describeFieldValue(waitField, config.typedValue)}</Text>}
        <Text variant="c2">Для решения HR соедините «Ожидание поля → Условие». Ожидание продолжит этот же запуск без отдельной задачи.</Text>
      </>}
      {node.kind === 'parallel-join' && <>
        <EditorChoice label="Продолжить поток" value={config.joinMode ?? 'and'} options={[{ value: 'and', label: 'И · после всех ветвей' }, { value: 'or', label: 'ИЛИ · после первой ветви' }]} onChange={joinMode => patch({ joinMode: joinMode as 'and' | 'or' })} />
        <Text variant="c2">{config.joinMode === 'or' ? 'Следующий шаг начнётся после первой ветки. Остальные запущенные задачи и действия продолжат выполняться. Поздние ветки не запустят продолжение повторно.' : 'Следующий шаг начнётся после завершения всех запущенных веток.'}</Text>
      </>}
      {node.kind === 'condition' && <Text variant="c2">Условие проверяет значение в момент выполнения. Если нужно дождаться решения в карточке, добавьте перед ним «Ожидать заполнения поля».</Text>}
      {['notify', 'task'].includes(node.kind) && <>
        <EditorInput label={node.kind === 'task' ? 'Название задачи' : 'Заголовок уведомления'} value={config.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
        {node.kind === 'notify' ? <EditorSelect label="Получатель" value={config.recipient || null} options={[{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)]} onValueChange={recipient => patch({ recipient: recipient ?? '' })} /> : <>
          <EditorSelect label="Постановщик" value={config.creator || null} options={employeeOptions(state)} onValueChange={creator => patch({ creator: creator ?? '' })} />
          <EditorSelect label="Исполнитель" value={config.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />
          <DateTimeField size={Size.Sm} label="Начало" value={config.startsAt} onChange={startsAt => patch({ startsAt: startsAt || undefined })} />
          <DateTimeField size={Size.Sm} label="Окончание" value={config.endsAt} onChange={endsAt => patch({ endsAt: endsAt || undefined })} />
          <DateTimeField size={Size.Sm} label="Крайний срок" value={config.deadline} onChange={deadline => patch({ deadline: deadline || undefined })} />
          <CheckBox label="Важная задача" checked={!!config.important} onChange={event => patch({ important: event.target.checked })} />
          <CheckBox label="Разрешить изменение крайнего срока" checked={!!config.allowDeadlineChange} onChange={event => patch({ allowDeadlineChange: event.target.checked })} />
          <CheckBox label="Ожидать завершения задачи" checked={!!config.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
          <div className="lab-field-grid"><EditorNumber label="Плановые часы" min={0} value={Math.floor((config.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (config.plannedMinutes ?? 0) % 60 })} /><EditorNumber label="Минуты" min={0} max={59} value={(config.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((config.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
          <EditorInput label="Теги через запятую" value={(config.tags ?? []).join(',')} onChange={event => patch({ tags: event.target.value.split(',') })} />
        </>}
        <EditorSelect label="Вставить поле в текст" value={null} options={fieldChoices([...processFields, { value: 'lead.id', label: 'ID лида', type: 'text' }, { value: 'process.name', label: 'Название процесса', type: 'text' }, { value: 'run.id', label: 'ID запуска', type: 'text' }])} onValueChange={field => { if (field) patch({ message: (config.message ?? '') + `{{${field}}}` }); }} />
      </>}
      {node.kind === 'automation' && (
        <AutomationProperties
          config={config}
          stages={stages}
          fields={processFields}
          onChange={(next) => onChange({ ...node, config: next })}
        />
      )}
      {node.kind === 'trigger' && (
        <>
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
        </>
      )}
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
          {config.field === 'stage' ? (
            <EditorChoice
              label="Значение этапа"
              value={config.value ?? ''}
              options={stageOptions}
              onChange={(value) => patch({ value })}
            />
          ) : (
            <FieldValueEditor size={Size.Sm} label="Новое значение"
              state={state}
              definition={{ ...(processFields.find(field => field.value === config.field)?.definition ?? { id: config.field ?? '', key: config.field ?? '', label: 'Значение', type: config.field === 'age' ? 'number' : 'text', scope: 'lead', source: 'system', section: '' }), required: false }}
              value={config.typedValue !== undefined ? config.typedValue : config.value ?? null}
              onChange={value => patch({ typedValue: value, value: value == null ? '' : String(value) })}
            />
          )}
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
      {(['task', 'notify'].includes(action ?? '') || node.kind === 'approval') && (
        <EditorTextArea
          label={node.kind === 'approval' ? 'Запрос на согласование' : 'Текст действия'}
          value={config.message ?? ''}
          onChange={(event) => patch({ message: event.target.value })}
        />
      )}
      {(node.kind === 'stage-transition' || action === 'stage-transition') && (
        <EditorChoice
          label="Целевой этап"
          value={config.stageId ?? ''}
          options={stageOptions}
          onChange={(stageId) => patch({ stageId })}
        />
      )}
      {node.kind === 'condition' && (
        <ConditionEditor group={config.condition!} processFields={processFields} stages={stages} onChange={(condition) => patch({ condition })} />
      )}
      {node.kind === 'switch' && (
        <>
          <EditorChoice
            label="Поле выбора"
            value={config.field ?? ''}
            options={processFields}
            onChange={(field) => patch({ field })}
          />
          {config.cases?.map((item, index) => (
            <Card key={item.id} size={Size.Xs} variant={CardVariant.Secondary} className="bp-port-card">
              <Card.Header>
                <Card.HeaderText>
                  <Card.Title as="h3">{item.title.trim() || `Вариант ${index + 1}`}</Card.Title>
                </Card.HeaderText>
                <Card.Actions>
                  <Button
                    iconOnly={Trash2}
                    size={Size.Xs}
                    type={Type.Ghost}
                    color={Color.Danger}
                    aria-label={`Удалить вариант ${index + 1}`}
                    title={`Удалить вариант ${index + 1}`}
                    onClick={() => patch({ cases: config.cases!.filter((other) => other.id !== item.id) })}
                  />
                </Card.Actions>
              </Card.Header>
              <Card.Content className="bp-stack">
                <EditorInput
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
          <Button
            size={Size.Xs}
            type={Type.Ghost} color={Color.Secondary}
            iconLeft={Plus}
            onClick={() =>
              patch({
                cases: [...(config.cases ?? []), { id: crypto.randomUUID(), title: 'Вариант', value: '' }],
              })
            }
          >
            Вариант
          </Button>
        </>
      )}
      {node.kind === 'wait' && (
        <>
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
          {config.waitMode === 'date' ? <DateTimeField size={Size.Sm} label="Продолжить в" value={config.scheduledAt} onChange={scheduledAt => patch({ scheduledAt })} /> : config.waitMode === 'condition' ? <ConditionEditor group={config.condition ?? newGroup()} processFields={processFields} stages={stages} onChange={condition => patch({ condition })} /> : config.waitMode === 'event' ? (
            <EditorChoice
              label="Событие"
              value={config.event ?? ''}
              options={eventOptions}
              onChange={(event) => patch({ event: event as BlockConfig['event'] })}
            />
          ) : (
            <EditorNumber
              label="Длительность, минуты"
              min={1}
              value={config.minutes}
              onChange={(minutes) => patch({ minutes })}
            />
          )}
        </>
      )}
      {node.kind === 'end' && <>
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
          <EditorChoice label="Стартовый этап" value={config.targetStageId ?? ''} options={state.funnels.filter(funnel => funnel.id === config.targetFunnelId).flatMap(funnel => availableTransferStages(funnel).map(stage => ({ value: stage.id, label: stage.title })))} onChange={targetStageId => patch({ targetStageId })} />
        </>}
        {config.finishMode === 'process' && <EditorChoice label="Целевой процесс" value={config.targetProcessId ?? ''} options={state.funnels.find(funnel => funnel.id === funnelId)?.automations?.filter(item => item.id !== process.id && item.published).map(item => ({ value: item.id, label: item.name })) ?? []} onChange={targetProcessId => patch({ targetProcessId })} />}
      </>}
      {node.kind === 'parallel-split' && (
        <EditorChoice
          label="Объединить ветки в блоке"
          value={config.joinId ?? ''}
          options={process.nodes
            .filter((item) => item.kind === 'parallel-join')
            .map((item) => ({ value: item.id, label: item.title }))}
          onChange={(joinId) => patch({ joinId })}
        />
      )}
      {onPortsChange && <>
        {canAddPort(node, 'input') && <PortEditor key={`${node.id}:input`} direction="input" node={node} process={process} onChange={onPortsChange} />}
        {canAddPort(node, 'output') && <PortEditor key={`${node.id}:output`} direction="output" node={node} process={process} onChange={onPortsChange} />}
      </>}
    </div>
  );
}

function PortEditor({ node, process, direction, onChange }: { node: AutomationNode; process: Automation; direction: PortDirection; onChange: (node: AutomationNode, edges: AutomationEdge[]) => void }) {
  const [removing, setRemoving] = useState<string | null>(null);
  const output = direction === 'output'; const key = output ? 'outputs' : 'inputs'; const list = output ? ports(node) : inputPorts(node);
  const connected = (id: string) => process.edges.filter(edge => output ? edge.source === node.id && edge.branch === id : edge.target === node.id && (edge.targetPort ?? 'input') === id);
  function remove(id: string) { onChange({ ...node, [key]: list.filter(port => port.id !== id) }, process.edges.filter(edge => !connected(id).some(link => link.id === edge.id))); setRemoving(null); }
  const addLabel = output ? 'Добавить выход' : 'Добавить вход';
  return <div className="bp-stack" data-port-editor={direction}>
    <Text weight="bold">{output ? 'Выходы' : 'Входы'}</Text>
    {list.map((port, index) => {
      const heading = portLabel(direction, index);
      const removeLabel = `Удалить ${heading}${port.title.trim() ? `: ${port.title.trim()}` : ''}`;
      return <Card key={port.id} size={Size.Xs} variant={CardVariant.Secondary} className="bp-port-card">
        <Card.Header>
          <Card.HeaderText>
            <Card.Title as="h3">{heading}</Card.Title>
          </Card.HeaderText>
          <Card.Actions>
            <Button
              iconOnly={Trash2}
              size={Size.Xs}
              type={Type.Ghost}
              color={Color.Danger}
              aria-label={removeLabel}
              title={removeLabel}
              disabled={!canRemovePort(node, direction, port.id)}
              onClick={() => connected(port.id).length ? setRemoving(port.id) : remove(port.id)}
            />
          </Card.Actions>
        </Card.Header>
        <Card.Content className="bp-stack">
          <EditorInput label="Название порта" value={port.title} onChange={event => onChange({ ...node, [key]: list.map(item => item.id === port.id ? { ...item, title: event.target.value } : item) }, process.edges)} />
          {output && hasOutputBranches(node) && port.branch !== undefined && <EditorChoice label="Результат ветки" value={port.branch} options={defaultOutputPorts(node).map(branch => ({ value: branch.id, label: branch.title }))} onChange={branch => onChange({ ...node, outputs: list.map(item => item.id === port.id ? { ...item, branch } : item) }, process.edges)} />}
        </Card.Content>
      </Card>;
    })}
    <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} iconLeft={Plus} aria-label={addLabel} title={addLabel} onClick={() => onChange(addNodePort(node, direction), process.edges)}>{addLabel}</Button>
    {removing && <Modal open size={Size.Sm} title="Удалить подключённый порт?" subtitle={list.find(port => port.id === removing)?.title || portLabel(direction, list.findIndex(port => port.id === removing))} onOpenChange={open => { if (!open) setRemoving(null); }} bottomSlot={<div className="bp-modal-footer"><Button size={Size.Sm} type={Type.Flat} onClick={() => setRemoving(null)}>Отмена</Button><Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={() => remove(removing)}>Удалить порт и связи</Button></div>}><Text>Будут удалены связи: {connected(removing).length}. Проверьте схему перед публикацией.</Text></Modal>}
  </div>;
}
