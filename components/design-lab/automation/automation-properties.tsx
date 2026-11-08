'use client';
import { Button, Color, Input, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  actionOptions,
  eventOptions,
  fields,
  type BlockConfig,
  type TriggerConfig,
  type ActionConfig,
} from '@/lib/automation/model';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';

export function AutomationProperties({
  config,
  stages,
  onChange,
}: {
  config: BlockConfig;
  stages: StageDefinition[];
  onChange: (config: BlockConfig) => void;
}) {
  const triggers = config.triggers ?? [];
  const actions = config.actions ?? [];
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  function triggerChange(id: string, patch: Partial<TriggerConfig>) {
    onChange({
      ...config,
      triggers: triggers.map((trigger) => (trigger.id === id ? { ...trigger, ...patch } : trigger)),
    });
  }
  function actionChange(id: string, patch: Partial<ActionConfig>) {
    onChange({
      ...config,
      actions: actions.map((action) => (action.id === id ? { ...action, ...patch } : action)),
    });
  }
  return (
    <div className="bp-stack">
      <Text weight="bold">Когда</Text>
      <Text>Сработало любое из событий</Text>
      {triggers.map((trigger, index) => (
        <div className="bp-condition-rule" key={trigger.id}>
          <Choice
            label={`Триггер ${index + 1}`}
            value={trigger.event ?? ''}
            options={eventOptions}
            onChange={(event) => triggerChange(trigger.id, { event: event as TriggerConfig['event'] })}
          />
          {['field-filled', 'field-changed'].includes(trigger.event ?? '') && (
            <Choice
              label="Поле"
              value={trigger.field ?? ''}
              options={fields}
              onChange={(field) => triggerChange(trigger.id, { field })}
            />
          )}
          {trigger.event === 'time' && (
            <Input
              label="Дата и время"
              type="datetime-local"
              value={trigger.scheduledAt ?? ''}
              onChange={(event) => triggerChange(trigger.id, { scheduledAt: event.target.value })}
            />
          )}
          <Button
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Danger}
            onClick={() =>
              onChange({ ...config, triggers: triggers.filter((item) => item.id !== trigger.id) })
            }
          >
            Удалить триггер
          </Button>
        </div>
      ))}
      <Button
        size={Size.Sm}
        type={Type.Outline}
        onClick={() =>
          onChange({ ...config, triggers: [...triggers, { id: crypto.randomUUID(), event: 'field-filled' }] })
        }
      >
        Добавить триггер
      </Button>
      <div className="bp-divider" />
      <Text weight="bold">Тогда</Text>
      <Text>Выполнить действия по порядку</Text>
      {actions.map((action, index) => (
        <div className="bp-condition-rule" key={action.id}>
          <Choice
            label={`Действие ${index + 1}`}
            value={action.action ?? ''}
            options={actionOptions}
            onChange={(kind) => actionChange(action.id, { action: kind as ActionConfig['action'] })}
          />
          {action.action === 'stage-transition' && (
            <Choice
              label="Целевой этап"
              value={action.stageId ?? ''}
              options={stageOptions}
              onChange={(stageId) => actionChange(action.id, { stageId })}
            />
          )}
          {action.action === 'assign-owner' && (
            <Input
              label="Ответственный HR"
              value={action.owner ?? ''}
              onChange={(event) => actionChange(action.id, { owner: event.target.value })}
            />
          )}
          {['task', 'notify'].includes(action.action ?? '') && (
            <TextArea
              label="Текст"
              value={action.message ?? ''}
              onChange={(event) => actionChange(action.id, { message: event.target.value })}
            />
          )}
          {action.action === 'set-field' && (
            <>
              <Choice
                label="Изменить поле"
                value={action.field ?? ''}
                options={fields}
                onChange={(field) => actionChange(action.id, { field, value: '' })}
              />
              {action.field === 'stage' ? (
                <Choice
                  label="Значение этапа"
                  value={action.value ?? ''}
                  options={stageOptions}
                  onChange={(value) => actionChange(action.id, { value })}
                />
              ) : (
                <Input
                  label="Новое значение"
                  type={action.field === 'age' ? 'number' : 'text'}
                  value={action.value ?? ''}
                  onChange={(event) => actionChange(action.id, { value: event.target.value })}
                />
              )}
            </>
          )}
          <div className="bp-row">
            <Button
              size={Size.Xs}
              type={Type.Ghost}
              disabled={index === 0}
              onClick={() => {
                const next = [...actions];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                onChange({ ...config, actions: next });
              }}
            >
              Выше
            </Button>
            <Button
              size={Size.Xs}
              type={Type.Ghost}
              disabled={index === actions.length - 1}
              onClick={() => {
                const next = [...actions];
                [next[index], next[index + 1]] = [next[index + 1], next[index]];
                onChange({ ...config, actions: next });
              }}
            >
              Ниже
            </Button>
            <Button
              size={Size.Xs}
              type={Type.Ghost}
              color={Color.Danger}
              onClick={() =>
                onChange({ ...config, actions: actions.filter((item) => item.id !== action.id) })
              }
            >
              Удалить действие
            </Button>
          </div>
        </div>
      ))}
      <Button
        size={Size.Sm}
        type={Type.Outline}
        onClick={() =>
          onChange({
            ...config,
            actions: [...actions, { id: crypto.randomUUID(), action: 'stage-transition' }],
          })
        }
      >
        Добавить действие
      </Button>
    </div>
  );
}
