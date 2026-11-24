'use client';
import { Button, Color, Segmented, Size, Text, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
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
import { EditorChoice, fieldChoices, readableFieldLabel } from './editor-field';
import { DateTimeField } from '../field-value-editor';
import { LeadActionEditor } from './lead-properties';
import { RuleHint, RuleSection, ruleSectionStartsOpen } from './rule-section';

const triggerHelp = 'Событие, после которого выполняются действия. Если событий несколько, действия запускаются при любом из них. Объединение «И» доступно только когда каждый триггер проверяет заполненность поля.';
const actionHelp = 'Действия выполняются по порядку сверху вниз.';

function triggerDetails(trigger: TriggerConfig): string {
  if (trigger.event === 'lead-created') return 'Срабатывает при создании лида. Дополнительные настройки не требуются.';
  if (trigger.event === 'field-changed') return 'Срабатывает при фактическом изменении выбранного поля. Сохранение того же значения не запускает действия.';
  if (trigger.event === 'field-filled') return 'Срабатывает, когда выбранное поле становится заполненным.';
  if (trigger.event === 'stage-changed') return 'Срабатывает при смене этапа. Исходный и целевой этап можно оставить любыми.';
  if (trigger.event === 'time') return 'Срабатывает в указанные дату и время.';
  return 'Выберите событие, после которого выполняются действия.';
}

function triggerConfigured(trigger: TriggerConfig): boolean {
  if (!trigger.event) return false;
  if (trigger.event === 'field-filled' || trigger.event === 'field-changed') return Boolean(trigger.field);
  if (trigger.event === 'time') return Boolean(trigger.scheduledAt);
  return true;
}

function fieldLabel(fields: ProcessField[], value: string | undefined): string | undefined {
  if (!value) return undefined;
  const field = fields.find((item) => item.value === value);
  return field ? readableFieldLabel(field) : value;
}

export function AutomationProperties({
  funnelId,
  config,
  stages,
  fields,
  onChange,
  showErrors,
}: {
  funnelId?: string;
  config: BlockConfig;
  showErrors?: boolean;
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
  function triggerSummary(trigger: TriggerConfig): string | undefined {
    const eventLabel = eventOptions.find((option) => option.value === trigger.event)?.label;
    if (!eventLabel) return undefined;
    const selectedField = fieldLabel(fields, trigger.field);
    if ((trigger.event === 'field-filled' || trigger.event === 'field-changed') && selectedField) {
      return `${eventLabel} · ${selectedField}`;
    }
    if (trigger.event === 'stage-changed' && (trigger.fromStageId || trigger.stageId)) {
      const from = stageOptions.find((option) => option.value === trigger.fromStageId)?.label ?? 'Любой этап';
      const to = stageOptions.find((option) => option.value === trigger.stageId)?.label ?? 'Любой этап';
      return `${eventLabel} · ${from} → ${to}`;
    }
    return eventLabel;
  }
  function actionSummary(action: ActionConfig): string | undefined {
    const typeLabel = actionOptions.find((option) => option.value === action.action)?.label;
    if (!typeLabel) return undefined;
    const selectedField = fieldLabel(fields, action.field);
    if (selectedField) return `${typeLabel} · ${selectedField}`;
    const stageLabel = stageOptions.find((option) => option.value === action.stageId)?.label;
    if (stageLabel) return `${typeLabel} · ${stageLabel}`;
    return typeLabel;
  }
  return (
    <div className="bp-stack bp-node-rules">
      <section className="bp-stack bp-sidebar-section" aria-label="Триггеры">
        <div className="bp-row bp-section-title">
          <span className="bp-section-heading-label">
            <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>Триггеры</Text>
            <RuleHint name="Триггеры" text={triggerHelp} />
          </span>
          <Button
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Secondary}
            iconLeft={Plus}
            onClick={() => setTriggers([...triggers, { id: crypto.randomUUID() }])}
          >
            Добавить триггер
          </Button>
        </div>
        {triggers.length > 1 && onlyFilledTriggers && (
          <Segmented
            size={Size.Sm}
            value={config.triggerMode ?? 'or'}
            options={triggerModes}
            onChange={(triggerMode) => onChange({ ...config, triggerMode })}
          />
        )}
        {triggers.map((trigger, index) => {
          const configured = triggerConfigured(trigger);
          return (
            <RuleSection
              key={trigger.id}
              label="Триггер"
              itemNumber={index + 1}
              summary={triggerSummary(trigger)}
              description={triggerDetails(trigger)}
              configured={configured}
              defaultOpen={ruleSectionStartsOpen(configured, index, triggers.length)}
              tone="condition"
              onRemove={() => setTriggers(triggers.filter((item) => item.id !== trigger.id))}
            >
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
      </section>
      <section className="bp-stack bp-sidebar-section" aria-label="Действия">
        <div className="bp-row bp-section-title">
          <span className="bp-section-heading-label">
            <Text as="h3" variant={TextVariant.B2} weight={TextWeight.Medium}>Действия</Text>
            <RuleHint name="Действия" text={actionHelp} />
          </span>
          <Button
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Secondary}
            iconLeft={Plus}
            onClick={() => onChange({
              ...config,
              actions: [...actions, { id: crypto.randomUUID() }],
            })}
          >
            Добавить действие
          </Button>
        </div>
        {actions.map((action, index) => {
          const configured = Boolean(action.action);
          return (
            <RuleSection
              key={action.id}
              label="Действие"
              itemNumber={index + 1}
              summary={actionSummary(action)}
              description={actionHelp}
              configured={configured}
              defaultOpen={ruleSectionStartsOpen(configured, index, actions.length)}
              tone="action"
              onRemove={() => onChange({ ...config, actions: actions.filter((item) => item.id !== action.id) })}
              onUp={actions.length > 1 ? () => moveAction(index, -1) : undefined}
              onDown={actions.length > 1 ? () => moveAction(index, 1) : undefined}
              first={index === 0}
              last={index === actions.length - 1}
            >
              <LeadActionEditor funnelId={funnelId} showErrors={showErrors} action={action} stages={stages} fields={fields} onChange={actionChange} />
            </RuleSection>
          );
        })}
      </section>
    </div>
  );
}
