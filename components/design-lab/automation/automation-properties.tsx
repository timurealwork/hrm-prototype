'use client';
import { Button, Color, Segmented, Separator, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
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
import { EditorChoice, fieldChoices } from './editor-field';
import { DateTimeField } from '../field-value-editor';
import { LeadActionEditor } from './lead-properties';
import { RuleSection } from './rule-section';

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
  const onlyFilledTriggers = triggers.length > 0 && triggers.every((trigger) => trigger.event === 'field-filled');
  function setTriggers(next: TriggerConfig[]) {
    const onlyFilled = next.length > 0 && next.every((trigger) => trigger.event === 'field-filled');
    onChange({ ...config, triggers: next, triggerMode: onlyFilled ? (config.triggerMode ?? 'or') : undefined });
  }
  function triggerChange(id: string, patch: Partial<TriggerConfig>) {
    setTriggers(triggers.map((trigger) => (trigger.id === id ? { ...trigger, ...patch } : trigger)));
  }
  function actionChange(next: ActionConfig) {
    onChange({
      ...config,
      actions: actions.map((action) => (action.id === next.id ? next : action)),
    });
  }
  function moveAction(index: number, direction: -1 | 1) {
    const next = [...actions];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ ...config, actions: next });
  }
  return (
    <div className="bp-stack bp-node-rules">
      <section className="bp-stack" aria-label="Триггеры">
        <div className="bp-section-copy">
          <Text as="h3" variant="b2" weight="medium">Когда</Text>
          <Text variant="c1" className="bp-rule-hint">Событие, после которого выполняются действия</Text>
        </div>
        {triggers.length > 1 && onlyFilledTriggers && (
          <Segmented
            size={Size.Sm}
            value={config.triggerMode ?? 'or'}
            options={triggerModes}
            onChange={(triggerMode) => onChange({ ...config, triggerMode })}
          />
        )}
        {triggers.length > 1 && !onlyFilledTriggers && <Text variant="c1" className="bp-rule-hint">Действия запускаются при любом из выбранных событий. Объединение «И» доступно для проверок заполненности полей.</Text>}
        {triggers.map((trigger) => {
          const eventLabel = eventOptions.find((option) => option.value === trigger.event)?.label ?? 'Выберите тип';
          return (
            <RuleSection key={trigger.id} label="Триггер" description={eventLabel} tone="condition" onRemove={() => setTriggers(triggers.filter((item) => item.id !== trigger.id))}>
              <EditorChoice
                label="Тип триггера"
                value={trigger.event ?? ''}
                options={eventOptions}
                placeholder="Выберите тип триггера"
                onChange={(event) => setTriggers(triggers.map((item) => item.id === trigger.id ? { id: item.id, event: event as TriggerConfig['event'] || undefined } : item))}
              />
              {(trigger.event === 'field-filled' || trigger.event === 'field-changed') && (
                <EditorChoice
                  label="Поле"
                  value={trigger.field ?? ''}
                  options={fieldChoices(fields.filter((field) => field.value !== 'stage'))}
                  onChange={(field) => triggerChange(trigger.id, { field })}
                />
              )}
              {trigger.event === 'lead-created' && <Text variant="c1" className="bp-rule-hint">Срабатывает при создании лида. Дополнительные настройки не требуются.</Text>}
              {trigger.event === 'field-changed' && <Text variant="c1" className="bp-rule-hint">Срабатывает при фактическом изменении выбранного поля. Сохранение того же значения не запускает действия.</Text>}
              {trigger.event === 'stage-changed' && <>
                <EditorChoice label="Исходный этап" value={trigger.fromStageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={(fromStageId) => triggerChange(trigger.id, { fromStageId: fromStageId || undefined })} />
                <EditorChoice label="Целевой этап" value={trigger.stageId ?? ''} options={[{ value: '', label: 'Любой этап' }, ...stageOptions]} onChange={(stageId) => triggerChange(trigger.id, { stageId: stageId || undefined })} />
              </>}
              {trigger.event === 'time' && (
                <DateTimeField
                  size={Size.Sm}
                  label="Дата и время запуска"
                  value={trigger.scheduledAt}
                  onChange={(scheduledAt) => triggerChange(trigger.id, { scheduledAt: scheduledAt || undefined })}
                />
              )}
            </RuleSection>
          );
        })}
        <Button
          size={Size.Xs}
          type={Type.Ghost} color={Color.Secondary}
          iconLeft={Plus}
          onClick={() => setTriggers([...triggers, { id: crypto.randomUUID() }])}
        >
          Триггер
        </Button>
      </section>
      <Separator margin="var(--bp-gap-sections) 0" width="100%" />
      <section className="bp-stack" aria-label="Действия">
        <div className="bp-section-copy">
          <Text as="h3" variant="b2" weight="medium">Тогда</Text>
          <Text variant="c1" className="bp-rule-hint">Выполнить действия по порядку</Text>
        </div>
        {actions.map((action, index) => {
          const actionLabel = actionOptions.find((option) => option.value === action.action)?.label ?? 'Выберите тип';
          return (
            <RuleSection
              key={action.id}
              label="Действие"
              description={actionLabel}
              tone="action"
              onRemove={() => onChange({ ...config, actions: actions.filter((item) => item.id !== action.id) })}
              onUp={actions.length > 1 ? () => moveAction(index, -1) : undefined}
              onDown={actions.length > 1 ? () => moveAction(index, 1) : undefined}
              first={index === 0}
              last={index === actions.length - 1}
            >
              <LeadActionEditor action={action} stages={stages} fields={fields} onChange={actionChange} />
            </RuleSection>
          );
        })}
        <Button
          size={Size.Xs}
          type={Type.Ghost} color={Color.Secondary}
          iconLeft={Plus}
          onClick={() => onChange({
            ...config,
            actions: [...actions, { id: crypto.randomUUID() }],
          })}
        >
          Действие
        </Button>
      </section>
    </div>
  );
}
