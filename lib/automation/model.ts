import type { StageDefinition } from '../hrm/model.ts';

export const blockKinds = [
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
export type Operator = 'filled' | 'empty' | 'eq' | 'neq' | 'contains' | 'gt' | 'lt';
export type Value = string | number | boolean;
export type Predicate = { id: string; type: 'rule'; field: string; operator: Operator; value: string };
export type ConditionGroup = {
  id: string;
  type: 'group';
  mode: 'and' | 'or';
  children: (Predicate | ConditionGroup)[];
};
export type TriggerConfig = { id: string; event?: EventKind; field?: string; scheduledAt?: string };
export type ActionConfig = {
  id: string;
  action?: ActionKind;
  field?: string;
  value?: string;
  owner?: string;
  stageId?: string;
  message?: string;
};
export type BlockConfig = {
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
  message?: string;
  condition?: ConditionGroup;
  cases?: { id: string; value: string; title: string }[];
  waitMode?: 'duration' | 'event';
  minutes?: number;
  scheduledAt?: string;
  joinId?: string;
};
export type AutomationNode = {
  id: string;
  kind: BlockKind;
  title: string;
  description: string;
  position: { x: number; y: number };
  config: BlockConfig;
};
export type AutomationEdge = { id: string; source: string; target: string; branch: string; title: string };
export type Automation = {
  id: string;
  name: string;
  sourceStageId?: string;
  example?: { stages: StageDefinition[]; startStageId: string; fields: ProcessField[] };
  version: 1;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  viewport: { x: number; y: number; zoom: number };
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
export type SimulationEvent = { kind: EventKind; field: string; at: string };
export const eventOptions: { value: EventKind; label: string }[] = [
  { value: 'lead-created', label: 'Создан лид' },
  { value: 'stage-changed', label: 'Изменён этап' },
  { value: 'field-changed', label: 'Изменено поле' },
  { value: 'field-filled', label: 'Поле заполнено' },
  { value: 'time', label: 'Наступило время' },
];
export type ProcessField = { value: string; label: string; type: 'text' | 'number' | 'stage' };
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
  { value: 'gt', label: 'Больше' },
  { value: 'lt', label: 'Меньше' },
];
export const actionOptions: { value: ActionKind; label: string }[] = [
  { value: 'set-field', label: 'Изменить поле' },
  { value: 'assign-owner', label: 'Назначить HR' },
  { value: 'stage-transition', label: 'Перевести на этап' },
  { value: 'task', label: 'Создать задачу' },
  { value: 'notify', label: 'Уведомление' },
];
export const blockCatalog: Record<BlockKind, { title: string; description: string; tone: string }> = {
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
export function createNode(kind: BlockKind, position: AutomationNode['position']): AutomationNode {
  const defaults: Partial<Record<BlockKind, BlockConfig>> = {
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
export function ports(node: AutomationNode): { id: string; title: string }[] {
  switch (node.kind) {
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
export function createAutomation(): Automation {
  const start = createNode('start', { x: 300, y: 60 });
  const trigger = createNode('automation', { x: 300, y: 240 });
  const end = createNode('end', { x: 300, y: 600 });
  return {
    id: crypto.randomUUID(),
    name: 'Новый процесс',
    version: 1,
    nodes: [start, trigger, end],
    edges: [
      { id: crypto.randomUUID(), source: start.id, target: trigger.id, branch: 'next', title: '' },
      { id: crypto.randomUUID(), source: trigger.id, target: end.id, branch: 'next', title: '' },
    ],
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}

export function entryNodes(process: Automation): AutomationNode[] {
  return process.nodes.filter(
    (node) =>
      node.kind === 'start' ||
      (['trigger', 'automation'].includes(node.kind) &&
        !process.edges.some((edge) => edge.target === node.id)),
  );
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
