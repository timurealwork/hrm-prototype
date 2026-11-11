'use client';
import { AutomationProperties } from './automation-properties';

import { Button, Color, Input, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  actionOptions,
  blockCatalog,
  eventOptions,
  fields,
  newGroup,
  newRule,
  operators,
  type Automation,
  type AutomationNode,
  type BlockConfig,
  type ConditionGroup,
  type ProcessField,
} from '@/lib/automation/model';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';

export function ConditionEditor({
  group,
  onChange,
  depth = 0,
}: {
  group: ConditionGroup;
  onChange: (group: ConditionGroup) => void;
  depth?: number;
}) {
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
                options={fields}
                onChange={(field) =>
                  onChange({
                    ...group,
                    children: group.children.map((item) =>
                      item.id === child.id ? { ...child, field } : item,
                    ),
                  })
                }
              />
              <Choice
                label="Сравнение"
                value={child.operator}
                options={operators}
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
                <Input
                  label="Значение"
                  value={child.value}
                  onChange={(event) =>
                    onChange({
                      ...group,
                      children: group.children.map((item) =>
                        item.id === child.id ? { ...child, value: event.target.value } : item,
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
          type={Type.Outline}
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
}: {
  node: AutomationNode;
  process: Automation;
  stages: StageDefinition[];
  processFields: ProcessField[];
  onChange: (node: AutomationNode) => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const config = node.config;
  const patch = (updates: Partial<BlockConfig>) => onChange({ ...node, config: { ...config, ...updates } });
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  const action = node.kind === 'action' ? config.action : undefined;
  return (
    <div className="bp-stack">
      <Text as="h2" variant="h4">
        {blockCatalog[node.kind].title}
      </Text>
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
              options={fields}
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
            options={fields}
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
            <Input
              label="Новое значение"
              type={config.field === 'age' ? 'number' : 'text'}
              value={config.value ?? ''}
              onChange={(event) => patch({ value: event.target.value })}
            />
          )}
        </>
      )}
      {(action === 'assign-owner' || node.kind === 'approval') && (
        <Input
          label={node.kind === 'approval' ? 'Согласующий HR' : 'Ответственный HR'}
          value={config.owner ?? ''}
          onChange={(event) => patch({ owner: event.target.value })}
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
        <ConditionEditor group={config.condition!} onChange={(condition) => patch({ condition })} />
      )}
      {node.kind === 'switch' && (
        <>
          <Choice
            label="Поле выбора"
            value={config.field ?? ''}
            options={fields}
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
            type={Type.Outline}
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
    </div>
  );
}
