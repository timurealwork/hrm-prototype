'use client';
import { useState } from 'react';
import { Button, Color, Input, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  eventOptions,
  type EventKind,
  type ProcessField,
  type SimulationEvent,
  type TestLead,
  type Value,
} from '@/lib/automation/model';
import { joinProgress, type Simulation } from '@/lib/automation/runtime';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';
import { FieldValueEditor } from '../field-value-editor';

const statuses = {
  running: 'Выполняется',
  waiting: 'Ожидает ответа',
  completed: 'Завершено',
  stopped: 'Остановлено',
  error: 'Ошибка выполнения',
};
export function SimulationPanel({
  initialEvent,
  fields,
  liveFields,
  showEventControls,
  leads,
  stages,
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
  initialEvent?: Pick<SimulationEvent, 'kind' | 'field'>;
  fields: ProcessField[];
  liveFields: boolean;
  showEventControls: boolean;
  leads: TestLead[];
  stages: StageDefinition[];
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
  const [selectedId, setSelectedId] = useState(leads[0]?.id ?? '');
  const [input, setInput] = useState<TestLead>(() => structuredClone(leads[0]));
  const [event, setEvent] = useState<SimulationEvent>({
    kind: initialEvent?.kind ?? 'lead-created',
    field: initialEvent?.field ?? 'phone',
    at: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
  });
  const [showInput, setShowInput] = useState(false);
  const [fieldDraft, setFieldDraft] = useState<{ field: string; value: Value } | null>(null);
  const active = run && ['running', 'waiting'].includes(run.status);
  const stageTitle = (id: string) => stages.find((stage) => stage.id === id)?.title ?? 'Удалённый этап';
  const editableFields = fields.filter((field) => field.value !== 'stage');
  const selectedField = editableFields.find((field) => field.value === fieldDraft?.field);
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
          label="Тестовый лид"
          value={selectedId}
          options={leads.map((lead) => ({ value: lead.id, label: lead.name }))}
          disabled={!!active}
          onChange={(id) => {
            setSelectedId(id);
            setInput(structuredClone(leads.find((lead) => lead.id === id)!));
          }}
        />
        {showEventControls && (
          <Choice
            label="Тестовое событие"
            value={event.kind}
            disabled={!!active}
            options={eventOptions.filter(option => ['lead-created', 'field-changed', 'stage-changed'].includes(option.value) || option.value === initialEvent?.kind)}
            onChange={(kind) => setEvent({ ...event, kind: kind as EventKind })}
          />
        )}
        {showEventControls && ['field-changed', 'field-filled'].includes(event.kind) && (
          <Choice
            label="Поле события"
            value={event.field}
            options={fields}
            disabled={!!active}
            onChange={(field) => setEvent({ ...event, field })}
          />
        )}
        {showEventControls && (
          <Input
            label="Время события"
            type="datetime-local"
            value={event.at}
            disabled={!!active}
            onChange={(e) => setEvent({ ...event, at: e.target.value })}
          />
        )}
        <Button
          size={Size.Sm}
          onClick={() => {
            setFieldDraft(null);
            onStart(input, event);
          }}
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
      {showInput && (
        <div className="bp-test-fields">
          {editableFields
            .map((field) => (
              <FieldValueEditor
                key={field.value}
                label={field.label}
                definition={field.definition ?? { id: field.value, key: field.value, label: field.label, type: field.type === 'stage' ? 'text' : field.type, source: 'system', scope: 'lead', section: '' }}
                value={input.fields[field.value] ?? null}
                disabled={!!active}
                onChange={(value) =>
                  setInput({ ...input, fields: { ...input.fields, [field.value]: value } })
                }
              />
            ))}
          <Choice
            label="Начальный этап"
            value={input.stageId}
            options={stages.map((stage) => ({ value: stage.id, label: stage.title }))}
            disabled={!!active}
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
          {liveFields && ['running', 'waiting'].includes(run.status) && <Choice size={Size.Sm} label="Изменить текущий этап в тесте" value={run.lead.stageId} options={stages.map(stage => ({ value: stage.id, label: stage.title }))} onChange={onStageChange} />}
          {liveFields && !['error', 'stopped'].includes(run.status) && (
            <form
              className="bp-row"
              onSubmit={(event) => {
                event.preventDefault();
                if (fieldDraft) onFieldChange(fieldDraft.field, fieldDraft.value);
              }}
            >
              <Choice
                label="Изменить поле кандидата"
                value={fieldDraft?.field ?? ''}
                options={editableFields}
                onChange={(field) => setFieldDraft({ field, value: run.lead.fields[field] ?? null })}
              />
              {fieldDraft && selectedField && (
                <FieldValueEditor
                  label={selectedField.label}
                  definition={selectedField.definition ?? { id: selectedField.value, key: selectedField.value, label: selectedField.label, type: selectedField.type === 'stage' ? 'text' : selectedField.type, scope: 'lead', source: 'system', section: '' }}
                  value={fieldDraft.value}
                  onChange={(value) => setFieldDraft({ field: fieldDraft.field, value })}
                />
              )}
              <Button
                size={Size.Sm}
                htmlType="submit"
                disabled={!fieldDraft || JSON.stringify(fieldDraft.value) === JSON.stringify(run.lead.fields[fieldDraft.field] ?? null)}
              >
                Применить
              </Button>
            </form>
          )}
          {run.process.nodes.filter(node => node.kind === 'parallel-join').map(node => { const progress = joinProgress(run, node.id); return progress ? <Text key={node.id}>{node.title} · {progress}</Text> : null; })}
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
                ) : !['automation', 'field', 'condition', 'node'].includes(item.kind) && (
                  <Button size={Size.Sm} type={Type.Flat} onClick={() => onResume(item.id, 'continue')}>
                    {item.kind === 'task' ? 'Завершить тестовую задачу' : item.kind === 'duration' ? 'Продвинуть виртуальное время' : 'Отправить тестовое событие'}
                  </Button>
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
              <table className="bp-result-table">
                <thead>
                  <tr>
                    <th>Поле</th>
                    <th>До</th>
                    <th>После</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field) => (
                    <tr key={field.value}>
                      <td>{field.label}</td>
                      <td>
                        {field.value === 'stage'
                          ? stageTitle(run.initialLead.stageId)
                          : String(run.initialLead.fields[field.value] ?? '—')}
                      </td>
                      <td>
                        {field.value === 'stage'
                          ? stageTitle(run.lead.stageId)
                          : String(run.lead.fields[field.value] ?? '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
