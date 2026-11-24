'use client';

import { Size } from '@games-alabuga/ui-kit-dev-redesign';
import type { ScheduledTime, TaskSchedule } from '@/lib/automation/model';
import { taskScheduleIssues } from '@/lib/automation/task-schedule';
import { DateTimeField } from '../field-value-editor';
import { DurationFields } from './duration-fields';
import { EditorChoice } from './editor-field';

type TimeMode = ScheduledTime['mode'];
const creationOptions = [
  { value: 'immediate', label: 'Сразу' },
  { value: 'duration', label: 'Через время' },
  { value: 'date', label: 'В дату' },
];
const deadlineOptions = [
  { value: 'none', label: 'Без срока' },
  { value: 'duration', label: 'Через время' },
  { value: 'date', label: 'До даты' },
];

function ScheduleField({ label, mode, options, value, issue, onMode, onChange }: {
  label: string;
  mode: string;
  options: { value: string; label: string }[];
  value?: ScheduledTime;
  issue?: string;
  onMode: (mode: string) => void;
  onChange: (value: ScheduledTime) => void;
}) {
  return <div className="bp-stack bp-rule-fields bp-task-schedule-field" role="group" aria-label={label}>
    <EditorChoice label={label} options={options} value={mode} onChange={onMode} error={!!issue} hintError={issue} />
    {value?.mode === 'duration' && <DurationFields withDays value={value.seconds} error={!!issue}
      onChange={seconds => onChange({ mode: 'duration', seconds })} />}
    {value?.mode === 'date' && <DateTimeField size={Size.Sm} label="Дата" value={value.at} withSeconds error={!!issue}
      onChange={at => onChange({ mode: 'date', at: at || undefined })} />}
  </div>;
}

export function TaskScheduleFields({ config, onChange, showErrors }: {
  config: TaskSchedule;
  onChange: (patch: TaskSchedule) => void;
  showErrors?: boolean;
}) {
  const creation = config.taskCreation;
  const deadline = config.taskDeadline ?? (config.deadline ? { mode: 'date' as const, at: config.deadline } : undefined);
  const issues = showErrors ? taskScheduleIssues(config) : undefined;
  return <>
    <ScheduleField label="Когда создать задачу" options={creationOptions} mode={creation?.mode ?? 'immediate'}
      value={creation?.mode === 'immediate' ? undefined : creation} issue={issues?.creation}
      onMode={mode => {
        if (mode !== (creation?.mode ?? 'immediate')) onChange({ taskCreation: { mode: mode as 'immediate' | TimeMode } });
      }}
      onChange={taskCreation => onChange({ taskCreation })} />
    <ScheduleField label="Крайний срок" options={deadlineOptions} mode={deadline?.mode ?? 'none'}
      value={deadline?.mode === 'none' ? undefined : deadline} issue={issues?.deadline}
      onMode={mode => {
        if (mode !== (deadline?.mode ?? 'none')) onChange({ taskDeadline: { mode: mode as 'none' | TimeMode }, deadline: undefined });
      }}
      onChange={taskDeadline => onChange({ taskDeadline, deadline: undefined })} />
  </>;
}
