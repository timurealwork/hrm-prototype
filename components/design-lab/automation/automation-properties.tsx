'use client';
import { Button, Color, Segmented, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  actionOptions,
  eventOptions,
  triggerModes,
  type BlockConfig,
  type TriggerConfig,
  type ActionConfig,
  type ProcessField,
} from '@/lib/automation/model';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';

export function AutomationProperties({
  config,
  stages,
  fields,
  onChange,
}: {
  config: BlockConfig;
  stages: StageDefinition[];
  fields: ProcessField[];
  onChange: (config: BlockConfig) => void;
}) {
  const triggers = config.triggers ?? [];
  const actions = config.actions ?? [];
  const stageOptions = stages.map((stage) => ({ value: stage.id, label: stage.title }));
  const hasLegacyTriggers = triggers.some((trigger) => trigger.event && trigger.event !== 'field-filled');
  function setTriggers(next: TriggerConfig[]) {
    const legacy = next.some((trigger) => trigger.event && trigger.event !== 'field-filled');
    onChange({ ...config, triggers: next, triggerMode: legacy ? undefined : (config.triggerMode ?? 'or') });
  }
  function triggerChange(id: string, patch: Partial<TriggerConfig>) {
    setTriggers(triggers.map((trigger) => (trigger.id === id ? { ...trigger, ...patch } : trigger)));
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
      {triggers.length > 1 && !hasLegacyTriggers && (
        <Segmented
          size={Size.Sm}
          value={config.triggerMode ?? 'or'}
          options={triggerModes}
          onChange={(triggerMode) => onChange({ ...config, triggerMode })}
        />
      )}
      {triggers.map((trigger, index) => (
        <div className="bp-condition-rule" key={trigger.id}>
          <Text weight="bold">
            {index + 1}. {eventOptions.find((option) => option.value === trigger.event)?.label ?? 'Поле заполнено'}
          </Text>
          {(!trigger.event || trigger.event === 'field-filled' || trigger.event === 'field-changed') && (
            <Choice
              label="Поле"
              value={trigger.field ?? ''}
              options={fields}
              disabled={trigger.event === 'field-changed'}
              onChange={(field) => triggerChange(trigger.id, { field, event: 'field-filled' })}
            />
          )}
          {trigger.event === 'time' && <Text>{trigger.scheduledAt}</Text>}
          <Button
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Danger}
            onClick={() =>
              setTriggers(triggers.filter((item) => item.id !== trigger.id))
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
          setTriggers([...triggers, { id: crypto.randomUUID(), event: 'field-filled' }])
        }
      >
        Добавить триггер
      </Button>
      <div className="bp-divider" />
      <Text weight="bold">Тогда</Text>
      <Text>Выполнить действия по порядку</Text>
      {actions.map((action, index) => (
        <div className="bp-condition-rule" key={action.id}>
          <Text weight="bold">
            {index + 1}. {actionOptions.find((option) => option.value === action.action)?.label ?? 'Перевести на этап'}
          </Text>
          {(!action.action || action.action === 'stage-transition') && (
            <Choice
              label="Целевой этап"
              value={action.stageId ?? ''}
              options={stageOptions}
              onChange={(stageId) => actionChange(action.id, { stageId, action: 'stage-transition' })}
            />
          )}
          {action.owner && <Text>{action.owner}</Text>}
          {action.message && <Text>{action.message}</Text>}
          {action.action === 'set-field' && (
            <Text>
              {fields.find((field) => field.value === action.field)?.label ?? action.field}
              {' — '}
              {stageOptions.find((stage) => stage.value === action.value)?.label ?? action.value}
            </Text>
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
