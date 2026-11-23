'use client';
import { useMemo, useState } from 'react';
import { Button, Color, Size, Table, Text, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import {
  eventOptions,
  type EventKind,
  type ProcessField,
  type SimulationEvent,
  type TestLead,
  type Value,
} from '@/lib/automation/model';
import { joinProgress, type Simulation } from '@/lib/automation/runtime';
import { describeFieldValue } from '@/lib/automation/field-wait';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { FieldDefinition, ProcessGraph, StageDefinition } from '@/lib/hrm/model';
import { outgoingStages } from '@/lib/hrm/stage-transitions';
import { Choice } from '../kit-field';
import { DateTimeField, FieldValueEditor } from '../field-value-editor';

const statuses = {
  running: 'Выполняется',
  waiting: 'Ожидает ответа',
  completed: 'Завершено',
  stopped: 'Остановлено',
  error: 'Ошибка выполнения',
};

type ResultRow = { id: string; label: string; before: string; after: string };

function emptyLead(stageId: string): TestLead {
  return {
    id: 'empty-lead',
    name: 'Нет тестовых лидов',
    fields: {},
    stageId,
    tasks: [],
    notifications: [],
  };
}

function inputDefinition(field: ProcessField): FieldDefinition {
  return { ...(field.definition ?? {
    id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type,
    scope: 'lead', source: 'system', section: '',
  }), required: false };
}

export function SimulationPanel({
  initialEvent,
  fields,
  liveFields,
  showEventControls,
  leads,
  stages,
  stageGraph,
  run,
  onStart,
  onFieldChange,
  onStageChange,
  onStep,
  onStop,
  onResume,
  playing,
  onPlaying,
  onFocus,
  onClose,
}: {
  initialEvent?: Pick<SimulationEvent, 'kind' | 'field'> & { compareChange?: boolean };
  fields: ProcessField[];
  liveFields: boolean;
  showEventControls: boolean;
  leads: TestLead[];
  stages: StageDefinition[];
  stageGraph?: ProcessGraph;
  run: Simulation | null;
  onStart: (lead: TestLead, event: SimulationEvent) => void;
  onFieldChange: (field: string, value: Value) => void;
  onStageChange: (stageId: string) => void;
  onStep: () => void;
  onStop: () => void;
  onResume: (id: string, decision: 'approved' | 'rejected' | 'continue') => void;
  playing: boolean;
  onPlaying: (value: boolean) => void;
  onFocus: (id: string) => void;
  onClose: () => void;
}) {
  const { state } = useHrm();
  const fallbackStageId = stages[0]?.id ?? '';
  const [selectedId, setSelectedId] = useState(leads[0]?.id ?? '');
  const [input, setInput] = useState<TestLead>(() =>
    leads[0] ? structuredClone(leads[0]) : emptyLead(fallbackStageId),
  );
  const [event, setEvent] = useState<SimulationEvent>({
    kind: initialEvent?.kind ?? 'lead-created',
    field: initialEvent?.field ?? 'phone',
    at: new Date().toISOString(),
  });
  const [showInput, setShowInput] = useState(false);
  const [fieldDraft, setFieldDraft] = useState<{ field: string; value: Value } | null>(null);
  const [nextValue, setNextValue] = useState<{ value: Value } | null>(null);
  const active = run && ['running', 'waiting'].includes(run.status);
  const testDestinations = run ? outgoingStages({ stages, graph: stageGraph }, run.lead.stageId) : [];
  const hasLeads = leads.length > 0;
  const stageTitle = (id: string) => stages.find((stage) => stage.id === id)?.title ?? 'Удалённый этап';
  const editableFields = fields.filter((field) => field.value !== 'stage');
  const eventField = initialEvent?.compareChange && event.kind === 'field-changed'
    ? editableFields.find(field => field.value === event.field) : undefined;
  const selectedField = editableFields.find((field) => field.value === fieldDraft?.field);
  const formatValue = (field: ProcessField, lead: TestLead) =>
    field.value === 'stage'
      ? stageTitle(lead.stageId)
      : describeFieldValue(field, lead.fields[field.value]);
  const resultRows = useMemo<ResultRow[]>(() => {
    if (!run) return [];
    return fields.map((field) => ({
      id: field.value,
      label: field.label,
      before: formatValue(field, run.initialLead),
      after: formatValue(field, run.lead),
    }));
  }, [fields, run, stages]);
  const resultColumns = useMemo<ColumnDef<ResultRow>[]>(
    () => [
      { accessorKey: 'label', header: 'Поле', size: 160 },
      { accessorKey: 'before', header: 'До', size: 140 },
      { accessorKey: 'after', header: 'После', size: 140 },
    ],
    [],
  );

  function startTest() {
    setFieldDraft(null);
    if (!eventField) return onStart(input, event);
    const oldValue = input.fields[eventField.value];
    const newValue = nextValue ? nextValue.value : oldValue;
    onStart({ ...input, fields: { ...input.fields, [eventField.value]: newValue } }, { ...event, oldValue, newValue });
  }

  return (
    <section className="bp-simulation" aria-label="Симуляция процесса">
      <div className="bp-row bp-section-title">
        <Text as="h2" variant="h4">
          Симуляция
        </Text>
        <Text>Тестовая копия лида</Text>
        <Button size={Size.Sm} type={Type.Flat} onClick={onClose}>
          Закрыть
        </Button>
      </div>
      <div className="bp-simulation-controls">
        <Choice
          size={Size.Sm}
          label="Тестовый лид"
          value={selectedId}
          options={
            hasLeads
              ? leads.map((lead) => ({ value: lead.id, label: lead.name }))
              : [{ value: '', label: 'Нет доступных лидов' }]
          }
          disabled={!!active || !hasLeads}
          onChange={(id) => {
            const next = leads.find((lead) => lead.id === id);
            if (!next) return;
            setSelectedId(id);
            setInput(structuredClone(next));
            setNextValue(null);
          }}
        />
        {showEventControls && (
          <Choice
            size={Size.Sm}
            label="Тестовое событие"
            value={event.kind}
            disabled={!!active}
            options={eventOptions.filter(
              (option) =>
                ['lead-created', 'field-changed', 'stage-changed'].includes(option.value) ||
                option.value === initialEvent?.kind,
            )}
            onChange={(kind) => { setNextValue(null); setEvent({ ...event, kind: kind as EventKind }); }}
          />
        )}
        {showEventControls && ['field-changed', 'field-filled'].includes(event.kind) && (
          <Choice
            size={Size.Sm}
            label="Поле события"
            value={event.field}
            options={initialEvent?.compareChange ? editableFields : fields}
            disabled={!!active}
            onChange={(field) => { setNextValue(null); setEvent({ ...event, field }); }}
          />
        )}
        {showEventControls && eventField && (
          <FieldValueEditor key={eventField.value} size={Size.Sm} label="Новое значение" state={state}
            definition={inputDefinition(eventField)}
            value={nextValue ? nextValue.value : input.fields[eventField.value]}
            disabled={!!active}
            onChange={value => setNextValue({ value })}
          />
        )}
        {showEventControls && (
          <DateTimeField
            size={Size.Sm}
            label="Время события"
            value={event.at}
            disabled={!!active}
            onChange={(at) => setEvent({ ...event, at: at || new Date().toISOString() })}
          />
        )}
        <Button
          size={Size.Sm}
          disabled={!hasLeads}
          onClick={startTest}
        >
          {run ? 'Перезапустить' : 'Запустить'}
        </Button>
        <Button size={Size.Sm} type={Type.Flat} disabled={run?.status !== 'running'} onClick={onStep}>
          Следующий шаг
        </Button>
        <Button size={Size.Sm} type={Type.Flat} disabled={!active} onClick={() => onPlaying(!playing)}>
          {playing ? 'Пауза' : 'Автопрогон'}
        </Button>
        <Button size={Size.Sm} type={Type.Flat} color={Color.Danger} disabled={!active} onClick={onStop}>
          Остановить
        </Button>
        <Button size={Size.Sm} type={Type.Flat} onClick={() => setShowInput((value) => !value)}>
          {showInput ? 'Скрыть данные' : 'Данные теста'}
        </Button>
      </div>
      {!hasLeads && (
        <Text variant="c2">Нет тестовых лидов для этой воронки. Добавьте лид или используйте демо-данные.</Text>
      )}
      {showInput && (
        <div className="bp-test-fields">
          {editableFields.map((field) => (
            <FieldValueEditor
              key={field.value}
              size={Size.Sm}
              label={field.label}
              definition={inputDefinition(field)}
              state={state}
              value={input.fields[field.value] ?? null}
              disabled={!!active || !hasLeads}
              onChange={(value) =>
                setInput({ ...input, fields: { ...input.fields, [field.value]: value } })
              }
            />
          ))}
          <Choice
            size={Size.Sm}
            label="Начальный этап"
            value={input.stageId}
            options={stages.map((stage) => ({ value: stage.id, label: stage.title }))}
            disabled={!!active || !hasLeads}
            onChange={(stageId) => setInput({ ...input, stageId })}
          />
        </div>
      )}
      {run && (
        <>
          <div className="bp-row" role="status">
            <Text weight="bold">
              {run.status === 'waiting' && run.pending.some((item) => item.kind === 'automation')
                ? 'Ожидает заполнения полей'
                : statuses[run.status]}
            </Text>
            <Text>Текущий этап — {stageTitle(run.lead.stageId)}</Text>
            <Text>Виртуальное время — {new Date(run.clock).toLocaleString('ru-RU')}</Text>
            <Text>В очереди — {run.queue.length}</Text>
          </div>
          {liveFields && ['running', 'waiting'].includes(run.status) && (
            <Choice
              size={Size.Sm}
              label="Изменить текущий этап в тесте"
              value={run.lead.stageId}
              options={[{ value: run.lead.stageId, label: stageTitle(run.lead.stageId) }, ...testDestinations.map(stage => ({ value: stage.id, label: stage.title }))]}
              disabled={!testDestinations.length}
              onChange={onStageChange}
            />
          )}
          {liveFields && !['error', 'stopped'].includes(run.status) && (
            <form
              className="bp-row bp-simulation-field-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (fieldDraft) onFieldChange(fieldDraft.field, fieldDraft.value);
              }}
            >
              <Choice
                size={Size.Sm}
                label="Изменить поле кандидата"
                value={fieldDraft?.field ?? ''}
                options={editableFields}
                onChange={(field) => setFieldDraft({ field, value: run.lead.fields[field] ?? null })}
              />
              {fieldDraft && selectedField && (
                <FieldValueEditor
                  size={Size.Sm}
                  label={selectedField.label}
                  definition={inputDefinition(selectedField)}
                  state={state}
                  value={fieldDraft.value}
                  onChange={(value) => setFieldDraft({ field: fieldDraft.field, value })}
                />
              )}
              <Button
                size={Size.Sm}
                htmlType="submit"
                disabled={
                  !fieldDraft ||
                  JSON.stringify(fieldDraft.value) ===
                    JSON.stringify(run.lead.fields[fieldDraft.field] ?? null)
                }
              >
                Применить
              </Button>
            </form>
          )}
          {run.process.nodes
            .filter((node) => node.kind === 'parallel-join')
            .map((node) => {
              const progress = joinProgress(run, node.id);
              return progress ? (
                <Text key={node.id}>
                  {node.title} · {progress}
                </Text>
              ) : null;
            })}
          {run.pending.map((item) => (
            <div className="bp-pending" key={item.id}>
              <Text>{item.message}</Text>
              <div className="bp-row">
                {item.kind === 'approval' ? (
                  <>
                    <Button size={Size.Sm} onClick={() => onResume(item.id, 'approved')}>
                      Согласовать
                    </Button>
                    <Button
                      size={Size.Sm}
                      type={Type.Flat}
                      color={Color.Danger}
                      onClick={() => onResume(item.id, 'rejected')}
                    >
                      Отклонить
                    </Button>
                  </>
                ) : (
                  !['automation', 'field', 'condition', 'node'].includes(item.kind) && (
                    <Button size={Size.Sm} type={Type.Flat} onClick={() => onResume(item.id, 'continue')}>
                      {item.kind === 'task'
                        ? 'Завершить тестовую задачу'
                        : item.kind === 'duration'
                          ? 'Продвинуть виртуальное время'
                          : 'Отправить тестовое событие'}
                    </Button>
                  )
                )}
              </div>
            </div>
          ))}
          <div className="bp-results">
            <div className="bp-stack">
              <Text weight="bold">Журнал выполнения · {run.log.length}</Text>
              <div className="bp-log" aria-label="Журнал выполнения">
                {run.log.length ? (
                  run.log.map((entry) => (
                    <Button
                      key={entry.step}
                      type={Type.Flat}
                      size={Size.Sm}
                      onClick={() => onFocus(entry.nodeId)}
                    >
                      {entry.step}. {entry.message}
                    </Button>
                  ))
                ) : (
                  <Text>Нажмите «Следующий шаг» или включите автопрогон.</Text>
                )}
              </div>
            </div>
            <div className="bp-stack">
              <Text weight="bold">
                {run.status === 'completed' ? 'Итоговое состояние' : 'Текущее состояние'} лида
              </Text>
              <Table
                aria-label="Состояние полей до и после"
                data={resultRows}
                columns={resultColumns}
                getRowId={(row) => row.id}
                showToolbar={false}
                compact
                embedded
                enableColumnFilters={false}
                enableGlobalFilter={false}
                enableRowSelection={false}
              />
              <Text weight="bold">Задачи · {run.lead.tasks.length}</Text>
              {run.lead.tasks.map((task, index) => (
                <Text key={index}>{task}</Text>
              ))}
              <Text weight="bold">Уведомления · {run.lead.notifications.length}</Text>
              {run.lead.notifications.map((notification, index) => (
                <Text key={index}>{notification}</Text>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
