'use client';
import { useState } from 'react';
import { AutomationProperties } from './automation-properties';

import { Button, CheckBox, Color, Input, InputNumber, Modal, Select, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  actionOptions,
  blockCatalog,
  eventOptions,
  fields,
  fieldWaitModes,
  newGroup,
  newRule,
  operators,
  operatorsForType,
  executionKind,
  ports,
  inputPorts,
  type Automation,
  type AutomationNode,
  type BlockConfig,
  type ConditionGroup,
  type ProcessField,
  type AutomationEdge,
} from '@/lib/automation/model';
import { FieldValueEditor, employeeOptions, DateTimeField } from '../field-value-editor';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { StageDefinition } from '@/lib/hrm/model';
import { describeFieldValue, fieldWaitDescription } from '@/lib/automation/field-wait';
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
            type={Type.Ghost}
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
          type={Type.Ghost}
          disabled={depth >= 7}
          onClick={() => onChange({ ...group, children: [...group.children, newGroup()] })}
        >
          + Группа
        </Button>
      </div>
    </div>
  );
}
export function NodeProperties({
  node,
  process,
  stages,
  processFields,
  onChange,
  onCopy,
  onDelete,
  onPortsChange,
}: {
  node: AutomationNode;
  process: Automation;
  stages: StageDefinition[];
  processFields: ProcessField[];
  onChange: (node: AutomationNode) => void;
  onCopy: () => void;
  onDelete: () => void;
  onPortsChange?: (node: AutomationNode, edges: AutomationEdge[]) => void;
}) {
  const { state } = useHrm();
  const config = node.config;
  const patch = (updates: Partial<BlockConfig>) => onChange({ ...node, config: { ...config, ...updates } });
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  const action = executionKind(node.kind) === 'action' ? config.action : undefined;
  const waitField = processFields.find(field => field.value === config.field);
  return (
    <div className="bp-stack">
      <Text as="h2" variant="h4">
        {blockCatalog[node.kind].title}
      </Text>
      <Input label="Название ноды" value={node.title} onChange={event => onChange({ ...node, title: event.target.value })} />
      {node.kind === 'field-changed' && <Choice label="Поле события" value={config.field ?? ''} options={processFields} onChange={field => patch({ field })} />}
      {node.kind === 'stage-changed' && <><Choice label="Исходный этап" value={config.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={fromStageId => patch({ fromStageId: fromStageId || undefined })} /><Choice label="Целевой этап" value={config.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={stageId => patch({ stageId: stageId || undefined })} /></>}
      {node.kind === 'wait-field' && <>
        <Choice label="Поле ожидания" value={config.field ?? ''} options={processFields.filter(field => field.value !== 'stage').map(field => ({ ...field, label: `${field.label} · ${field.definition?.scope === 'candidate' ? 'Кандидат' : 'Текущее участие'}` }))} onChange={field => patch({ field, typedValue: undefined, ...(config.fieldWaitMode === 'equals' && !operatorsForType(processFields.find(item => item.value === field)?.type ?? 'text').includes('eq') ? { fieldWaitMode: 'filled' } : {}) })} />
        <Choice label="Когда продолжить" value={config.fieldWaitMode ?? 'filled'} options={fieldWaitModes.filter(mode => mode.value !== 'equals' || !!waitField && operatorsForType(waitField.type).includes('eq'))} onChange={fieldWaitMode => patch({ fieldWaitMode: fieldWaitMode as BlockConfig['fieldWaitMode'] })} />
        {config.fieldWaitMode === 'equals' && waitField && <FieldValueEditor
          key={waitField.value}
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
        <Choice label="Продолжить поток" value={config.joinMode ?? 'and'} options={[{ value: 'and', label: 'И · после всех ветвей' }, { value: 'or', label: 'ИЛИ · после первой ветви' }]} onChange={joinMode => patch({ joinMode: joinMode as 'and' | 'or' })} />
        <Text variant="c2">{config.joinMode === 'or' ? 'Следующий шаг начнётся после первой ветки. Остальные запущенные задачи и действия продолжат выполняться. Поздние ветки не запустят продолжение повторно.' : 'Следующий шаг начнётся после завершения всех запущенных веток.'}</Text>
      </>}
      {node.kind === 'condition' && <Text variant="c2">Условие проверяет значение в момент выполнения. Если нужно дождаться решения в карточке, добавьте перед ним «Ожидать заполнения поля».</Text>}
      {['notify', 'task'].includes(node.kind) && <>
        <Input label={node.kind === 'task' ? 'Название задачи' : 'Заголовок уведомления'} value={config.subject ?? ''} onChange={event => patch({ subject: event.target.value })} />
        {node.kind === 'notify' ? <Select label="Получатель" value={config.recipient || null} options={[{ value: '{{owner}}', label: 'Ответственный за лида' }, ...employeeOptions(state)]} onValueChange={recipient => patch({ recipient: recipient ?? '' })} /> : <>
          <Select label="Постановщик" value={config.creator || null} options={employeeOptions(state)} onValueChange={creator => patch({ creator: creator ?? '' })} />
          <Select label="Исполнитель" value={config.owner || null} options={employeeOptions(state)} onValueChange={owner => patch({ owner: owner ?? '' })} />
          <DateTimeField label="Начало" value={config.startsAt} onChange={startsAt => patch({ startsAt: startsAt || undefined })} />
          <DateTimeField label="Окончание" value={config.endsAt} onChange={endsAt => patch({ endsAt: endsAt || undefined })} />
          <DateTimeField label="Крайний срок" value={config.deadline} onChange={deadline => patch({ deadline: deadline || undefined })} />
          <CheckBox label="Важная задача" checked={!!config.important} onChange={event => patch({ important: event.target.checked })} />
          <CheckBox label="Разрешить изменение крайнего срока" checked={!!config.allowDeadlineChange} onChange={event => patch({ allowDeadlineChange: event.target.checked })} />
          <CheckBox label="Ожидать завершения задачи" checked={!!config.waitForTask} onChange={event => patch({ waitForTask: event.target.checked })} />
          <div className="lab-field-grid"><InputNumber label="Плановые часы" min={0} value={Math.floor((config.plannedMinutes ?? 0) / 60)} onChange={hours => patch({ plannedMinutes: (hours ?? 0) * 60 + (config.plannedMinutes ?? 0) % 60 })} /><InputNumber label="Минуты" min={0} max={59} value={(config.plannedMinutes ?? 0) % 60} onChange={minutes => patch({ plannedMinutes: Math.floor((config.plannedMinutes ?? 0) / 60) * 60 + (minutes ?? 0) })} /></div>
          <Input label="Теги через запятую" value={(config.tags ?? []).join(',')} onChange={event => patch({ tags: event.target.value.split(',') })} />
        </>}
        <Select label="Вставить поле в текст" value={null} options={[...processFields, { value: 'lead.id', label: 'ID лида' }, { value: 'process.name', label: 'Название процесса' }, { value: 'run.id', label: 'ID запуска' }]} onValueChange={field => { if (field) patch({ message: (config.message ?? '') + `{{${field}}}` }); }} />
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
          <Choice
            label="Событие запуска"
            value={config.event ?? ''}
            options={eventOptions}
            onChange={(event) => patch({ event: event as BlockConfig['event'] })}
          />
          {['field-changed', 'field-filled'].includes(config.event ?? '') && (
            <Choice
              label="Поле события"
              value={config.field ?? ''}
              options={processFields}
              onChange={(field) => patch({ field })}
            />
          )}
          {config.event === 'time' && (
            <Input
              label="Дата и время запуска"
              type="datetime-local"
              value={config.scheduledAt ?? ''}
              onChange={(event) => patch({ scheduledAt: event.target.value })}
            />
          )}
        </>
      )}
      {node.kind === 'action' && (
        <Choice
          label="Действие"
          value={config.action ?? ''}
          options={actionOptions}
          onChange={(action) => patch({ action: action as BlockConfig['action'] })}
        />
      )}
      {action === 'set-field' && (
        <>
          <Choice
            label="Поле"
            value={config.field ?? ''}
            options={processFields}
            onChange={(field) => patch({ field, value: '' })}
          />
          {config.field === 'stage' ? (
            <Choice
              label="Значение этапа"
              value={config.value ?? ''}
              options={stageOptions}
              onChange={(value) => patch({ value })}
            />
          ) : (
            <FieldValueEditor
              label="Новое значение"
              state={state}
              definition={{ ...(processFields.find(field => field.value === config.field)?.definition ?? { id: config.field ?? '', key: config.field ?? '', label: 'Значение', type: config.field === 'age' ? 'number' : 'text', scope: 'lead', source: 'system', section: '' }), required: false }}
              value={config.typedValue !== undefined ? config.typedValue : config.value ?? null}
              onChange={value => patch({ typedValue: value, value: value == null ? '' : String(value) })}
            />
          )}
        </>
      )}
      {(action === 'assign-owner' || node.kind === 'approval') && (
        <Select
          label={node.kind === 'approval' ? 'Согласующий HR' : 'Ответственный HR'}
          value={config.owner || null}
          options={employeeOptions(state)}
          onValueChange={owner => patch({ owner: owner ?? '' })}
        />
      )}
      {(['task', 'notify'].includes(action ?? '') || node.kind === 'approval') && (
        <TextArea
          label={node.kind === 'approval' ? 'Запрос на согласование' : 'Текст действия'}
          value={config.message ?? ''}
          onChange={(event) => patch({ message: event.target.value })}
        />
      )}
      {(node.kind === 'stage-transition' || action === 'stage-transition') && (
        <Choice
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
          <Choice
            label="Поле выбора"
            value={config.field ?? ''}
            options={processFields}
            onChange={(field) => patch({ field })}
          />
          {config.cases?.map((item) => (
            <div className="bp-condition-rule" key={item.id}>
              <Input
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
              <Input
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
              <Button
                size={Size.Xs}
                type={Type.Ghost}
                color={Color.Danger}
                onClick={() => patch({ cases: config.cases!.filter((other) => other.id !== item.id) })}
              >
                Удалить вариант
              </Button>
            </div>
          ))}
          <Button
            size={Size.Sm}
            type={Type.Flat}
            onClick={() =>
              patch({
                cases: [...(config.cases ?? []), { id: crypto.randomUUID(), title: 'Вариант', value: '' }],
              })
            }
          >
            Добавить вариант
          </Button>
        </>
      )}
      {node.kind === 'wait' && (
        <>
          <Choice
            label="Ожидать"
            value={config.waitMode ?? 'duration'}
            options={[
              { value: 'duration', label: 'Время' },
              { value: 'event', label: 'Событие' },
            ]}
            onChange={(mode) => patch({ waitMode: mode as 'duration' | 'event' })}
          />
          {config.waitMode === 'event' ? (
            <Choice
              label="Событие"
              value={config.event ?? ''}
              options={eventOptions}
              onChange={(event) => patch({ event: event as BlockConfig['event'] })}
            />
          ) : (
            <Input
              label="Длительность, минуты"
              type="number"
              min={1}
              value={String(config.minutes ?? '')}
              onChange={(event) => patch({ minutes: Number(event.target.value) })}
            />
          )}
        </>
      )}
      {node.kind === 'parallel-split' && (
        <Choice
          label="Объединить ветки в блоке"
          value={config.joinId ?? ''}
          options={process.nodes
            .filter((item) => item.kind === 'parallel-join')
            .map((item) => ({ value: item.id, label: item.title }))}
          onChange={(joinId) => patch({ joinId })}
        />
      )}
      {['parallel-split', 'parallel-join'].includes(node.kind) && onPortsChange && <PortEditor node={node} process={process} onChange={onPortsChange} />}
    </div>
  );
}

function PortEditor({ node, process, onChange }: { node: AutomationNode; process: Automation; onChange: (node: AutomationNode, edges: AutomationEdge[]) => void }) {
  const [removing, setRemoving] = useState<string | null>(null);
  const output = node.kind === 'parallel-split'; const key = output ? 'outputs' : 'inputs'; const list = output ? ports(node) : inputPorts(node);
  const connected = (id: string) => process.edges.filter(edge => output ? edge.source === node.id && edge.branch === id : edge.target === node.id && (edge.targetPort ?? 'input') === id);
  function remove(id: string) { onChange({ ...node, [key]: list.filter(port => port.id !== id) }, process.edges.filter(edge => !connected(id).some(link => link.id === edge.id))); setRemoving(null); }
  return <div className="bp-stack"><Text weight="bold">{output ? 'Выходы' : 'Входы'}</Text>{list.map(port => <div className="bp-condition-rule" key={port.id}><Input label="Название порта" value={port.title} onChange={event => onChange({ ...node, [key]: list.map(item => item.id === port.id ? { ...item, title: event.target.value } : item) }, process.edges)} /><Button size={Size.Xs} type={Type.Ghost} color={Color.Danger} disabled={list.length <= 2} onClick={() => connected(port.id).length ? setRemoving(port.id) : remove(port.id)}>Удалить порт</Button></div>)}<Button type={Type.Flat} size={Size.Sm} onClick={() => onChange({ ...node, [key]: [...list, { id: crypto.randomUUID(), title: `Ветка ${list.length + 1}` }] }, process.edges)}>+ Добавить {output ? 'выход' : 'вход'}</Button>{removing && <Modal open title="Удалить подключённый порт?" onOpenChange={open => { if (!open) setRemoving(null); }} bottomSlot={<div className="bp-row"><Button type={Type.Ghost} onClick={() => setRemoving(null)}>Отмена</Button><Button color={Color.Danger} onClick={() => remove(removing)}>Удалить порт и связи</Button></div>}><Text>Будут удалены связи: {connected(removing).length}. Проверьте схему перед публикацией.</Text></Modal>}</div>;
}
