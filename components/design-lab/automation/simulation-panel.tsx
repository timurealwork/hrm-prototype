'use client';
import { useState } from 'react';
import { Button, Color, Input, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  eventOptions,
  fields,
  type EventKind,
  type SimulationEvent,
  type TestLead,
} from '@/lib/automation/model';
import { type Simulation } from '@/lib/automation/runtime';
import type { StageDefinition } from '@/lib/hrm/model';
import { Choice } from '../kit-field';

const statuses = {
  running: 'Выполняется',
  waiting: 'Ожидает ответа',
  completed: 'Завершено',
  stopped: 'Остановлено',
  error: 'Ошибка выполнения',
};
export function SimulationPanel({
  initialEvent,
  leads,
  stages,
  run,
  onStart,
  onStep,
  onStop,
  onResume,
  playing,
  onPlaying,
  onFocus,
  onClose,
}: {
  initialEvent?: Pick<SimulationEvent, 'kind' | 'field'>;
  leads: TestLead[];
  stages: StageDefinition[];
  run: Simulation | null;
  onStart: (lead: TestLead, event: SimulationEvent) => void;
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
    at: '2026-11-08T12:00',
  });
  const [showInput, setShowInput] = useState(false);
  const active = run && ['running', 'waiting'].includes(run.status);
  const stageTitle = (id: string) => stages.find((stage) => stage.id === id)?.title ?? 'Удалённый этап';
  return (
    <section className="bp-simulation" aria-label="Симуляция процесса">
      <div className="bp-row bp-section-title">
        <Text as="h2" variant="h4">
          Симуляция
        </Text>
        <Text>Тестовая копия лида</Text>
        <Button size={Size.Sm} type={Type.Ghost} onClick={onClose}>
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
        <Choice
          label="Тестовое событие"
          value={event.kind}
          disabled={!!active}
          options={eventOptions}
          onChange={(kind) => setEvent({ ...event, kind: kind as EventKind })}
        />
        {['field-changed', 'field-filled'].includes(event.kind) && (
          <Choice
            label="Поле события"
            value={event.field}
            options={fields}
            disabled={!!active}
            onChange={(field) => setEvent({ ...event, field })}
          />
        )}
        <Input
          label="Время события"
          type="datetime-local"
          value={event.at}
          disabled={!!active}
          onChange={(e) => setEvent({ ...event, at: e.target.value })}
        />
        <Button
          size={Size.Sm}
          onClick={() => {
            onPlaying(false);
            onStart(input, event);
          }}
        >
          {run ? 'Перезапустить' : 'Запустить'}
        </Button>
        <Button size={Size.Sm} type={Type.Outline} disabled={run?.status !== 'running'} onClick={onStep}>
          Следующий шаг
        </Button>
        <Button size={Size.Sm} type={Type.Ghost} disabled={!active} onClick={() => onPlaying(!playing)}>
          {playing ? 'Пауза' : 'Автопрогон'}
        </Button>
        <Button size={Size.Sm} type={Type.Ghost} color={Color.Danger} disabled={!active} onClick={onStop}>
          Остановить
        </Button>
        <Button size={Size.Sm} type={Type.Ghost} onClick={() => setShowInput((value) => !value)}>
          {showInput ? 'Скрыть данные' : 'Данные теста'}
        </Button>
      </div>
      {showInput && (
        <div className="bp-test-fields">
          {fields
            .filter((field) => field.value !== 'stage')
            .map((field) => (
              <Input
                key={field.value}
                label={field.label}
                type={field.type === 'number' ? 'number' : 'text'}
                value={String(input.fields[field.value] ?? '')}
                disabled={!!active}
                onChange={(e) =>
                  setInput({ ...input, fields: { ...input.fields, [field.value]: e.target.value } })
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
            <Text weight="bold">{statuses[run.status]}</Text>
            <Text>Виртуальное время — {new Date(run.clock).toLocaleString('ru-RU')}</Text>
            <Text>В очереди — {run.queue.length}</Text>
          </div>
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
                      type={Type.Outline}
                      color={Color.Danger}
                      onClick={() => onResume(item.id, 'rejected')}
                    >
                      Отклонить
                    </Button>
                  </>
                ) : (
                  <Button size={Size.Sm} type={Type.Outline} onClick={() => onResume(item.id, 'continue')}>
                    {item.kind === 'duration' ? 'Продвинуть виртуальное время' : 'Отправить тестовое событие'}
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
                      type={Type.Ghost}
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
