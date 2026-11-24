import type { StageDefinition, FieldDefinition, FieldType } from '../hrm/model.ts';
import type { FieldComparison } from '../hrm/field-comparison.ts';

export const blockKinds = [
  'lead',
  'lead-created', 'field-changed', 'stage-changed', 'assign-owner', 'notify', 'task', 'set-field', 'wait-field',
  'start',
  'automation',
  'trigger',
  'action',
  'condition',
  'switch',
  'wait',
  'approval',
  'stage-transition',
  'parallel-split',
  'parallel-join',
  'end',
] as const;
export type BlockKind = (typeof blockKinds)[number];
export type EventKind = 'lead-created' | 'stage-changed' | 'field-changed' | 'field-filled' | 'time';
export type ActionKind = 'set-field' | 'assign-owner' | 'stage-transition' | 'task' | 'notify';
export type Operator = 'filled' | 'empty' | 'eq' | 'neq' | 'contains' | 'notcontains' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'notin';
export type NodeActivation = { event: 'lead-created' | 'field-changed' | 'stage-changed'; field?: string; fieldMode?: 'filled' | 'changed'; fieldCondition?: FieldComparison | { op: '' } | { op: 'changed' }; fromStageId?: string; stageId?: string };
export type Value = unknown;
export type Predicate = { id: string; type: 'rule'; field: string; operator: Operator; value: string };
export type ConditionGroup = {
  id: string;
  type: 'group';
  mode: 'and' | 'or';
  children: (Predicate | ConditionGroup)[];
};
export type TriggerConfig = { id: string; event?: EventKind; field?: string; scheduledAt?: string; fromStageId?: string; stageId?: string };
export type ScheduledTime = { mode: 'duration'; seconds?: number } | { mode: 'date'; at?: string };
export type TaskSchedule = {
  taskCreation?: { mode: 'immediate' } | ScheduledTime;
  taskDeadline?: { mode: 'none' } | ScheduledTime;
  deadline?: string;
};
export type ActionConfig = TaskSchedule & {
  id: string;
  action?: ActionKind;
  field?: string;
  value?: string;
  owner?: string;
  stageId?: string;
  rejectionReason?: string;
  message?: string;
  typedValue?: unknown;
  subject?: string;
  recipient?: string;
  creator?: string;
  waitForTask?: boolean;
  startsAt?: string;
  endsAt?: string;
  important?: boolean;
  allowDeadlineChange?: boolean;
  plannedMinutes?: number;
  tags?: string[];
};
export type LeadGroup = {
  id: string;
  title: string;
  condition?: ConditionGroup;
  actions: ActionConfig[];
  outputId: string;
  outputPortId?: string;
};
export type BlockConfig = TaskSchedule & {
  standard?: boolean;
  activation?: NodeActivation;
  onNoMatch?: 'else' | 'wait';
  groups?: LeadGroup[];
  groupMode?: 'first' | 'all';
  fallbackTitle?: string;
  fallbackEnabled?: boolean;
  finishMode?: 'end' | 'funnel' | 'process';
  targetFunnelId?: string;
  targetProcessId?: string;
  targetStageId?: string;
  triggers?: TriggerConfig[];
  // Saved event-based blocks have no mode. A mode enables checking current field values.
  triggerMode?: 'and' | 'or';
  actions?: ActionConfig[];
  event?: EventKind;
  field?: string;
  value?: string;
  action?: ActionKind;
  owner?: string;
  stageId?: string;
  rejectionReason?: string;
  message?: string;
  condition?: ConditionGroup;
  cases?: { id: string; value: string; title: string }[];
  waitMode?: 'duration' | 'date' | 'condition' | 'event';
  durationSeconds?: number;
  minutes?: number;
  scheduledAt?: string;
  joinId?: string;
  fromStageId?: string;
  typedValue?: unknown;
  fieldWaitMode?: 'filled' | 'changed' | 'equals';
  recipient?: string;
  subject?: string;
  creator?: string;
  startsAt?: string;
  endsAt?: string;
  important?: boolean;
  allowDeadlineChange?: boolean;
  plannedMinutes?: number;
  tags?: string[];
  waitForTask?: boolean;
  joinMode?: 'and' | 'or';
};
export type Port = { id: string; title: string; branch?: string };
export type AutomationNode = {
  id: string;
  kind: BlockKind;
  title: string;
  description: string;
  position: { x: number; y: number };
  config: BlockConfig;
  inputs?: Port[];
  outputs?: Port[];
};
export type AutomationEdge = { id: string; source: string; target: string; branch: string; title: string; targetPort?: string };
export type Automation = {
  id: string;
  name: string;
  sourceStageId?: string;
  entryNodeId?: string;
  example?: { stages: StageDefinition[]; startStageId: string; fields: ProcessField[] };
  version: 1;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  viewport: { x: number; y: number; zoom: number };
  published?: Automation;
  publishedAt?: string;
};
export type Issue = { message: string; nodeId?: string; edgeId?: string };
export type TestLead = {
  id: string;
  name: string;
  fields: Record<string, Value>;
  stageId: string;
  tasks: string[];
  notifications: string[];
};
export type SimulationEvent = { kind: EventKind; field: string; at: string; fromStageId?: string; toStageId?: string; source?: 'manual' | 'automation'; sourceRunId?: string; sourceNodeId?: string; oldValue?: unknown; newValue?: unknown };
export const fieldWaitModes = [
  { value: 'filled', label: 'Заполнено' },
  { value: 'changed', label: 'Изменено' },
  { value: 'equals', label: 'Равно значению' },
] satisfies { value: NonNullable<BlockConfig['fieldWaitMode']>; label: string }[];
export const eventOptions: { value: EventKind; label: string }[] = [
  { value: 'lead-created', label: 'Создан лид' },
  { value: 'stage-changed', label: 'Изменён этап' },
  { value: 'field-changed', label: 'Изменено поле' },
  { value: 'field-filled', label: 'Поле заполнено' },
  { value: 'time', label: 'Наступило время' },
];

export function waitDurationSeconds(config: Pick<BlockConfig, 'durationSeconds' | 'minutes'>) {
  return config.durationSeconds ?? (config.minutes === undefined ? undefined : config.minutes * 60);
}

export function formatWaitDuration(config: Pick<BlockConfig, 'durationSeconds' | 'minutes'>) {
  const duration = waitDurationSeconds(config);
  if (!duration) return '0 сек.';
  const hours = Math.floor(duration / 3600);
  const minutes = Math.floor(duration % 3600 / 60);
  const seconds = duration % 60;
  return [hours ? `${hours} ч` : '', minutes ? `${minutes} мин.` : '', seconds ? `${seconds} сек.` : ''].filter(Boolean).join(' ');
}
export type ProcessField = { value: string; label: string; type: FieldType | 'stage'; definition?: FieldDefinition };
export const fields: ProcessField[] = [
  { value: 'name', label: 'ФИО', type: 'text' },
  { value: 'phone', label: 'Телефон', type: 'text' },
  { value: 'email', label: 'Email', type: 'text' },
  { value: 'age', label: 'Возраст', type: 'number' },
  { value: 'owner', label: 'Ответственный HR', type: 'text' },
  { value: 'status', label: 'Статус', type: 'text' },
  { value: 'documents', label: 'Документы', type: 'text' },
  { value: 'resume', label: 'Резюме', type: 'text' },
  { value: 'stage', label: 'Этап', type: 'stage' },
];
export const triggerModes = [
  { value: 'and', label: 'Все — И' },
  { value: 'or', label: 'Любое — ИЛИ' },
] satisfies { value: NonNullable<BlockConfig['triggerMode']>; label: string }[];
export const operators: { value: Operator; label: string }[] = [
  { value: 'filled', label: 'Заполнено' },
  { value: 'empty', label: 'Не заполнено' },
  { value: 'eq', label: 'Равно' },
  { value: 'neq', label: 'Не равно' },
  { value: 'contains', label: 'Содержит' },
  { value: 'notcontains', label: 'Не содержит' },
  { value: 'gt', label: 'Больше' },
  { value: 'gte', label: 'Больше или равно' },
  { value: 'lt', label: 'Меньше' },
  { value: 'lte', label: 'Меньше или равно' },
  { value: 'in', label: 'Входит в набор' },
  { value: 'notin', label: 'Не входит в набор' },
];
export const actionOptions: { value: ActionKind; label: string }[] = [
  { value: 'set-field', label: 'Изменить поле' },
  { value: 'assign-owner', label: 'Назначить ответственного' },
  { value: 'stage-transition', label: 'Перевести на этап' },
  { value: 'task', label: 'Создать задачу' },
  { value: 'notify', label: 'Отправить уведомление в HRM' },
];
export const blockCatalog: Record<BlockKind, { title: string; description: string; tone: string }> = {
  lead: { title: 'Универсальный нод', description: 'Триггер, условия и действия', tone: 'brand' },
  'lead-created': { title: 'Создан лид', description: 'Запуск при создании участия', tone: 'info' },
  'field-changed': { title: 'Изменено поле', description: 'Запуск при изменении значения', tone: 'info' },
  'stage-changed': { title: 'Смена этапа', description: 'Запуск при реальном переходе', tone: 'info' },
  'assign-owner': { title: 'Назначить ответственного', description: 'Выбрать сотрудника', tone: 'brand' },
  notify: { title: 'Уведомление', description: 'Отправить уведомление в приложение', tone: 'brand' },
  task: { title: 'Создать задачу', description: 'Создать задачу и дождаться результата', tone: 'brand' },
  'set-field': { title: 'Изменить поле', description: 'Сохранить значение поля', tone: 'brand' },
  'wait-field': { title: 'Ожидать заполнения поля', description: 'Продолжить после заполнения без задачи', tone: 'info' },
  automation: {
    title: 'Автоматизация',
    description: 'Проверка заполненности полей и последовательность действий',
    tone: 'brand',
  },
  start: { title: 'Начало', description: 'Точка входа в процесс', tone: 'positive' },
  trigger: { title: 'Триггер', description: 'Проверка события запуска', tone: 'info' },
  action: { title: 'Действие', description: 'Задача, уведомление или изменение данных', tone: 'brand' },
  condition: { title: 'Условие', description: 'Проверка полей, ветви Да и Нет', tone: 'warning' },
  switch: { title: 'Выбор варианта', description: 'Ветвление по значению поля', tone: 'warning' },
  wait: { title: 'Ожидание', description: 'Пауза до времени или события', tone: 'info' },
  approval: { title: 'Согласование', description: 'Решение ответственного HR', tone: 'info' },
  'stage-transition': { title: 'Перевод на этап', description: 'Выбор этапа текущей воронки', tone: 'brand' },
  'parallel-split': {
    title: 'Параллельные ветки',
    description: 'Одновременный запуск ветвей',
    tone: 'brand',
  },
  'parallel-join': {
    title: 'Объединение веток',
    description: 'Ожидание всех параллельных ветвей',
    tone: 'brand',
  },
  end: { title: 'Завершение', description: 'Конец выполнения', tone: 'positive' },
};
export function newRule(): Predicate {
  return { id: crypto.randomUUID(), type: 'rule', field: 'phone', operator: 'filled', value: '' };
}
export function newGroup(): ConditionGroup {
  return { id: crypto.randomUUID(), type: 'group', mode: 'and', children: [newRule()] };
}
export function newLeadGroup(): LeadGroup {
  return { id: crypto.randomUUID(), title: 'Группа 1', actions: [], outputId: crypto.randomUUID() };
}
export const nodeLibrary: { title: string; kinds: BlockKind[] }[] = [
  { title: 'Универсальный нод', kinds: ['lead'] },
  { title: 'Триггеры', kinds: ['lead-created', 'field-changed', 'stage-changed'] },
  { title: 'Действия', kinds: ['assign-owner', 'notify', 'task', 'set-field', 'stage-transition'] },
  { title: 'Управление процессом', kinds: ['condition', 'switch', 'wait', 'parallel-split', 'parallel-join', 'end'] },
];
export function createNode(kind: BlockKind, position: AutomationNode['position']): AutomationNode {
  const defaults: Partial<Record<BlockKind, BlockConfig>> = {
    lead: { groups: [newLeadGroup()], groupMode: 'first', fallbackTitle: 'Иначе' },
    'lead-created': { event: 'lead-created' },
    'field-changed': { event: 'field-changed' },
    'stage-changed': { event: 'stage-changed' },
    'assign-owner': { action: 'assign-owner' },
    notify: { action: 'notify', subject: '', message: '' },
    task: { action: 'task', subject: '', message: '', waitForTask: true },
    'set-field': { action: 'set-field' },
    'parallel-join': { joinMode: 'and' },
    automation: {
      triggerMode: 'and',
      triggers: [{ id: crypto.randomUUID(), event: 'field-filled' }],
      actions: [{ id: crypto.randomUUID(), action: 'stage-transition' }],
    },
    trigger: { event: 'lead-created' },
    action: { action: 'task', message: '' },
    condition: { condition: newGroup() },
    switch: { field: 'status', cases: [{ id: crypto.randomUUID(), value: '', title: 'Вариант 1' }] },
    wait: { waitMode: 'duration', minutes: 60 },
    approval: { owner: '', message: '' },
  };
  return {
    id: crypto.randomUUID(),
    kind,
    title: blockCatalog[kind].title,
    description: '',
    position,
    config: defaults[kind] ?? {},
  };
}
export function defaultOutputPorts(node: AutomationNode): Port[] {
  switch (node.kind) {
    case 'lead':
      return [...(node.config.groups ?? []).map(group => ({ id: group.outputId, title: group.title })), ...(node.config.fallbackEnabled === false ? [] : [{ id: 'default', title: node.config.fallbackTitle || 'Иначе' }])];
    case 'end':
      return [];
    case 'condition':
      return [
        { id: 'true', title: 'Да' },
        { id: 'false', title: 'Нет' },
      ];
    case 'approval':
      return [
        { id: 'approved', title: 'Согласовано' },
        { id: 'rejected', title: 'Отклонено' },
      ];
    case 'switch':
      return [
        ...(node.config.cases ?? []).map((item) => ({ id: item.id, title: item.title })),
        { id: 'default', title: 'Иначе' },
      ];
    default:
      return [{ id: 'next', title: node.kind === 'parallel-split' ? 'Ветки' : 'Далее' }];
  }
}
export function hasOutputBranches(node: AutomationNode): boolean {
  return ['lead', 'condition', 'switch', 'approval'].includes(node.kind);
}
export function ports(node: AutomationNode): Port[] {
  const defaults = defaultOutputPorts(node);
  if (!node.outputs) return defaults;
  if (!hasOutputBranches(node)) return node.outputs;
  // Configured outcomes always keep their original IDs; extra ports can share an outcome.
  return [
    ...defaults.map(port => ({ ...port, ...node.outputs!.find(item => item.id === port.id) })),
    ...node.outputs.filter(port => !defaults.some(item => item.id === port.id)),
  ];
}
export function outputBranch(node: AutomationNode, portId: string): string {
  return ports(node).find(port => port.id === portId)?.branch ?? portId;
}
export function createAutomation(): Automation {
  const start = createNode('lead-created', { x: 60, y: 120 });
  const trigger = createNode('lead', { x: 420, y: 120 });
  const end = createNode('end', { x: 780, y: 120 });
  return {
    id: crypto.randomUUID(),
    name: 'Новый процесс',
    version: 1,
    nodes: [start, trigger, end],
    edges: [
      { id: crypto.randomUUID(), source: start.id, target: trigger.id, branch: 'next', title: '' },
      ...ports(trigger).map(port => ({ id: crypto.randomUUID(), source: trigger.id, target: end.id, branch: port.id, title: '' })),
    ],
    viewport: { x: 320, y: 140, zoom: 0.8 },
  };
}

export function entryNodes(process: Automation): AutomationNode[] {
  if (process.entryNodeId) return process.nodes.filter(node => node.id === process.entryNodeId);
  return process.nodes.filter(
    (node) =>
      node.kind === 'start' ||
      (['trigger', 'automation', 'lead-created', 'field-changed', 'stage-changed'].includes(node.kind) &&
        !process.edges.some((edge) => edge.target === node.id)),
  );
}

export function inputPorts(node: AutomationNode): Port[] {
  if (['start', 'lead-created', 'field-changed', 'stage-changed'].includes(node.kind)) return [];
  return node.inputs ?? [{ id: 'input', title: 'Вход' }];
}
export function executionKind(kind: BlockKind): BlockKind {
  if (['lead-created', 'field-changed', 'stage-changed'].includes(kind)) return 'trigger';
  if (['assign-owner', 'notify', 'task', 'set-field'].includes(kind)) return 'action';
  return kind;
}
export function operatorsForType(type: ProcessField['type']): Operator[] {
  if (type === 'stage') return ['filled', 'empty', 'eq', 'neq', 'in', 'notin'];
  if (['file', 'repeat', 'richtext'].includes(type)) return ['filled', 'empty'];
  if (['number', 'money', 'date', 'datetime', 'time'].includes(type)) return ['filled', 'empty', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte'];
  if (['boolean', 'employee', 'entity', 'choice'].includes(type)) return ['filled', 'empty', 'eq', 'neq'];
  if (type === 'enum') return ['filled', 'empty', 'eq', 'neq', 'in', 'notin'];
  return ['filled', 'empty', 'eq', 'neq', 'contains', 'notcontains', 'in', 'notin'];
}

export function fieldToStageAutomation(field: string, stageId: string, stageTitle: string): Automation {
  const rule = createNode('automation', { x: 300, y: 60 });
  rule.title = 'Автоматизация';
  rule.config = {
    triggers: [{ id: crypto.randomUUID(), event: 'field-filled', field }],
    actions: [{ id: crypto.randomUUID(), action: 'stage-transition', stageId }],
  };
  const end = createNode('end', { x: 300, y: 500 });
  return {
    id: crypto.randomUUID(),
    name: `Заполнено поле «${fields.find((item) => item.value === field)?.label ?? field}» → ${stageTitle}`,
    version: 1,
    nodes: [rule, end],
    edges: [{ id: crypto.randomUUID(), source: rule.id, target: end.id, branch: 'next', title: '' }],
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}
