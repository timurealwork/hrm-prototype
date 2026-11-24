import type { ScheduledTime, TaskSchedule } from './model.ts';

export function scheduledTime(value: ScheduledTime | undefined, from: number): number | undefined {
  if (!value) return undefined;
  if (value.mode === 'date') return value.at ? Date.parse(value.at) : undefined;
  if (value.seconds !== undefined) return from + value.seconds * 1000;
}

export function taskDeadline(config: TaskSchedule, createdAt: number) {
  const schedule = config.taskDeadline;
  if (!schedule) return config.deadline;
  if (schedule.mode === 'none') return undefined;
  const time = scheduledTime(schedule, createdAt);
  return time === undefined ? undefined : new Date(time).toISOString();
}

function timeIssue(value: ScheduledTime): string | undefined {
  if (value.mode === 'date') {
    if (!Number.isFinite(scheduledTime(value, 0))) return 'Укажите корректные дату и время.';
    return;
  }
  if (!Number.isSafeInteger(value.seconds) || value.seconds! <= 0) return 'Укажите интервал больше нуля.';
  const time = scheduledTime(value, Date.now());
  if (!Number.isFinite(new Date(time!).getTime())) return 'Укажите меньший интервал.';
}

export function taskScheduleIssues(config: TaskSchedule) {
  const { taskCreation, taskDeadline } = config;
  const creation = taskCreation && taskCreation.mode !== 'immediate' ? timeIssue(taskCreation) : undefined;
  let deadline = taskDeadline && taskDeadline.mode !== 'none' ? timeIssue(taskDeadline) : undefined;
  const absoluteDeadline = taskDeadline?.mode === 'date' ? taskDeadline.at : !taskDeadline ? config.deadline : undefined;
  if (!deadline && absoluteDeadline && !Number.isFinite(Date.parse(absoluteDeadline))) deadline = 'Укажите корректные дату и время.';
  if (!creation && !deadline && taskCreation?.mode === 'date' && taskCreation.at && absoluteDeadline
    && Date.parse(absoluteDeadline) < Date.parse(taskCreation.at)) {
    deadline = 'Крайний срок раньше запланированного создания задачи.';
  }
  return { creation, deadline };
}
