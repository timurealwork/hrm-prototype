import {
  eventOptions,
  entryNodes,
  fields,
  triggerModes,
  operators,
  executionKind,
  outputBranch,
  formatWaitDuration,
  waitDurationSeconds,
  type BlockConfig,
  type Automation,
  type AutomationEdge,
  type AutomationNode,
  type TriggerConfig,
  type ConditionGroup,
  type ProcessField,
  type SimulationEvent,
  type TestLead,
  type Value,
} from './model.ts';
import { validateAutomation } from './validate.ts';
import type { ProcessGraph, StageDefinition } from '../hrm/model.ts';
import { createStageGraph, stageRouteError, type StageModel } from '../hrm/stage-transitions.ts';
import { present } from '../hrm/custom-fields.ts';
import { describeFieldValue, fieldWaitDescription, fieldWaitReady, sameFieldValue } from './field-wait.ts';
import { eventMatchesActivation } from './standard-node.ts';
import { scheduledTime, taskDeadline } from './task-schedule.ts';
import { activationOperatorLabel } from './field-activation.ts';

type Frame = { group: string; joinId: string; branch: string; expected: number };
export type Token = { nodeId: string; frames: Frame[]; taskCreationReady?: true; activationState?: { initialValue?: unknown; accepted: boolean }; automationVisit?: number; automationStep?: number; leadStep?: { groupIds: string[]; groupIndex: number; actionIndex: number } };
export type Pending = {
  id: string;
  nodeId: string;
  token: Token;
  kind: 'duration' | 'event' | 'approval' | 'automation' | 'field' | 'task' | 'condition' | 'node';
  due?: number;
  resumeAction?: true;
  event?: string;
  initialFieldValue?: unknown;
  message: string;
};
export type LogEntry = { step: number; nodeId: string; message: string; time: number; lead: TestLead; input?: TestLead };
export type RuntimeEffect = { id: string; nodeId: string; config: BlockConfig; taskCreatedAt?: number };
type SimulationContext = {
  transferred?: boolean;
  transferPath?: string[];
  stages?: StageDefinition[];
  stageGraph?: ProcessGraph;
  fields?: ProcessField[];
  required?: { field: string; fromStageId: string }[];
};
export type Simulation = {
  process: Automation;
  stageIds: string[];
  context: SimulationContext;
  stageVisit: number;
  fired: Set<string>;
  status: 'running' | 'waiting' | 'completed' | 'stopped' | 'error';
  lead: TestLead;
  initialLead: TestLead;
  event: SimulationEvent;
  queue: Token[];
  pending: Pending[];
  arrivals: Record<string, string[]>;
  sequence: number;
  clock: number;
  activeNodeId?: string;
  traversedEdges: string[];
  completedNodes: string[];
  log: LogEntry[];
  effects?: RuntimeEffect[];
  releasedJoins?: string[];
};
export function evaluate(group: ConditionGroup, lead: TestLead, processFields: ProcessField[] = fields): boolean {
  const results = group.children.map((rule) => {
    if (rule.type === 'group') return evaluate(rule, lead, processFields);
    const actual = rule.field === 'stage' ? lead.stageId : lead.fields[rule.field];
    const comparable = actual && typeof actual === 'object' && 'amount' in actual ? actual.amount : actual;
    const value = String(comparable ?? '');
    switch (rule.operator) {
      case 'filled':
        return present(actual);
      case 'empty':
        return !present(actual);
      case 'eq':
        return Array.isArray(actual) ? actual.includes(rule.value) : value === rule.value;
      case 'neq':
        return Array.isArray(actual) ? !actual.includes(rule.value) : value !== rule.value;
      case 'contains':
        return value.toLowerCase().includes(rule.value.toLowerCase());
      case 'notcontains':
        return !value.toLowerCase().includes(rule.value.toLowerCase());
      case 'gt':
      case 'gte':
      case 'lt':
      case 'lte':
        if (!present(actual)) return false;
        { const type = processFields.find(field => field.value === rule.field)?.type;
          const left = type === 'money' && typeof actual === 'object' && actual && 'amount' in actual ? Number(actual.amount) : ['date', 'datetime', 'time'].includes(type ?? '') ? value : Number(value);
          const right = typeof left === 'number' ? Number(rule.value) : rule.value;
          return rule.operator === 'gt' ? left > right : rule.operator === 'gte' ? left >= right : rule.operator === 'lte' ? left <= right : left < right;
        }
      case 'in': return rule.value.split(',').map(item => item.trim()).some(item => Array.isArray(actual) ? actual.includes(item) : value === item);
      case 'notin': return !rule.value.split(',').map(item => item.trim()).some(item => Array.isArray(actual) ? actual.includes(item) : value === item);
    }
  });
  return group.mode === 'and' ? results.every(Boolean) : results.some(Boolean);
}
export function startSimulation(
  process: Automation,
  lead: TestLead,
  event: SimulationEvent,
  stageIds: string[],
  context: SimulationContext = {},
): Simulation {
  const simulationContext = {
    stages: process.example?.stages,
    fields: process.example?.fields,
    stageGraph: process.example ? createStageGraph(process.example.stages) : undefined,
    ...context,
  };
  const issues = validateAutomation(process, stageIds, simulationContext.fields);
  if (issues.length) throw new Error('Исправьте ошибки схемы перед запуском.');
  const start = entryNodes(process)[0];
  const clock = Date.parse(event.at);
  if (!Number.isFinite(clock)) throw new Error('Укажите время тестового события.');
  return {
    process: structuredClone(process),
    stageIds: [...stageIds],
    context: structuredClone(simulationContext),
    stageVisit: 0,
    fired: new Set(),
    status: 'running',
    lead: structuredClone(lead),
    initialLead: structuredClone(lead),
    event: structuredClone(event),
    queue: [{ nodeId: start.id, frames: [] }],
    pending: [],
    arrivals: {},
    sequence: 0,
    clock,
    traversedEdges: [],
    completedNodes: [],
    log: [],
  };
}
function record(run: Simulation, nodeId: string, message: string) {
  run.log.push({
    step: run.log.length + 1,
    nodeId,
    message,
    time: run.clock,
    lead: structuredClone(run.lead),
  });
}
function status(run: Simulation) {
  if (['error', 'stopped'].includes(run.status)) return;
  run.status = run.queue.length
    ? 'running'
    : run.pending.length
      ? 'waiting'
      : Object.keys(run.arrivals).length
        ? 'error'
        : 'completed';
}
function follow(run: Simulation, token: Token, edges: AutomationEdge[]) {
  for (const edge of edges) {
    run.traversedEdges.push(edge.id);
    run.queue.push({ nodeId: edge.target, frames: structuredClone(token.frames), automationVisit: run.stageVisit });
  }
}
function changeStage(run: Simulation, stageId: string) {
  if (run.lead.stageId === stageId) return;
  const fromStageId = run.lead.stageId;
  run.lead.stageId = stageId;
  run.stageVisit++;
  wakeFieldChecks(run, 'stage', { kind: 'stage-changed', field: 'stage', fromStageId, toStageId: stageId, at: new Date(run.clock).toISOString() });
}
function activationReady(run: Simulation, node: AutomationNode, token: Token, event?: SimulationEvent): boolean {
  const activation = node.config.activation;
  if (!activation || token.activationState?.accepted) return true;
  const isEntry = entryNodes(run.process)[0]?.id === node.id;
  const current = activation.field === 'stage' ? run.lead.stageId : run.lead.fields[activation.field ?? ''];
  token.activationState ??= { initialValue: structuredClone(current), accepted: false };
  if (activation.event === 'field-changed' && activation.fieldCondition) {
    const change = event ?? (isEntry && !run.context.transferred ? run.event : undefined);
    token.activationState.accepted = !!change && eventMatchesActivation(activation, change, run.context.fields);
  } else if (activation.event === 'field-changed' && activation.fieldMode === 'filled') token.activationState.accepted = present(current);
  else if (isEntry && !event) token.activationState.accepted = !!run.context.transferred || eventMatchesActivation(activation, run.event);
  else if (event && activation.event === 'field-changed') {
    const field = (run.context.fields ?? fields).find(item => item.value === activation.field);
    token.activationState.accepted = event.field === activation.field && !sameFieldValue(current, token.activationState.initialValue, field);
  } else if (event) token.activationState.accepted = eventMatchesActivation(activation, event);
  return token.activationState.accepted;
}
function waitOnNode(run: Simulation, node: AutomationNode, token: Token, message: string) {
  run.pending.push({ id: `pending-${++run.sequence}`, nodeId: node.id, token: structuredClone(token), kind: 'node', message });
  record(run, node.id, message);
  run.log.at(-1)!.input = structuredClone(run.lead);
  status(run);
}
function conditionDetails(run: Simulation, group: ConditionGroup): string {
  return group.children.map(rule => {
    if (rule.type === 'group') return `(${conditionDetails(run, rule)})`;
    const field = (run.context.fields ?? fields).find(field => field.value === rule.field);
    const actual = rule.field === 'stage' ? stageTitle(run, run.lead.stageId) : describeFieldValue(field, run.lead.fields[rule.field]);
    const operator = operators.find(option => option.value === rule.operator)?.label ?? rule.operator;
    if (['empty', 'filled'].includes(rule.operator)) return `«${fieldTitle(run, rule.field)}»: ${actual} · ${operator}`;
    const target = (value: string) => rule.field === 'stage' ? stageTitle(run, value)
      : field?.type === 'boolean' ? value === 'true' ? 'Да' : 'Нет'
      : field?.type === 'money' ? value : describeFieldValue(field, value);
    const expected = ['in', 'notin'].includes(rule.operator) ? rule.value.split(',').map(value => target(value.trim())).join(', ') : target(rule.value);
    return `«${fieldTitle(run, rule.field)}»: ${actual} · ${operator} · ${expected}`;
  }).join(group.mode === 'or' ? ' ИЛИ ' : ' И ');
}
function stageTitle(run: Simulation, id: string) {
  return run.context.stages?.find((stage) => stage.id === id)?.title ?? id;
}
function fieldTitle(run: Simulation, id: string) {
  return (run.context.fields ?? fields).find((field) => field.value === id)?.label ?? id;
}
function fieldFilled(lead: TestLead, field: string) {
  return present(field === 'stage' ? lead.stageId : lead.fields[field]);
}
function transition(run: Simulation, targetId: string) {
  const sourceId = run.lead.stageId;
  if (!run.stageIds.includes(sourceId) || !run.stageIds.includes(targetId))
    throw new Error('Исходный или целевой этап отсутствует в текущей воронке.');
  const target = stageTitle(run, targetId);
  if (run.context.stages && run.context.stageGraph) {
    const error = stageRouteError({ stages: run.context.stages, graph: run.context.stageGraph }, sourceId, targetId);
    if (error) throw new Error(error);
  }
  if (targetId === sourceId) return `Лид уже находится на этапе «${target}».`;
  const sourceOrder = run.context.stages?.find((stage) => stage.id === sourceId)?.order;
  const targetOrder = run.context.stages?.find((stage) => stage.id === targetId)?.order;
  if (sourceOrder !== undefined && targetOrder !== undefined && targetOrder > sourceOrder) {
    const missing = (run.context.required ?? []).filter(({ field, fromStageId }) => {
      const from = run.context.stages?.find((stage) => stage.id === fromStageId);
      return (from?.order ?? 0) <= sourceOrder && !fieldFilled(run.lead, field);
    });
    if (missing.length)
      throw new Error(`Переход с этапа «${stageTitle(run, sourceId)}» на этап «${target}» требует заполнить поля: ${missing.map(({ field }) => fieldTitle(run, field)).join(', ')}.`);
  }
  changeStage(run, targetId);
  return `Лид переведён с этапа «${stageTitle(run, sourceId)}» на этап «${target}».`;
}
function checkFields(run: Simulation, node: AutomationNode, token: Token): boolean {
  const checks = node.config.triggers!.map(({ field }) => ({
    field: field!,
    filled: fieldFilled(run.lead, field!),
  }));
  const mode = node.config.triggerMode;
  const ready = mode === 'and' ? checks.every((check) => check.filled) : checks.some((check) => check.filled);
  const rule = checks.length === 1 ? 'одно поле' : triggerModes.find((option) => option.value === mode)!.label;
  const details = checks.map(({ field, filled }) => `«${fieldTitle(run, field)}» — ${filled ? 'заполнено' : 'не заполнено'}`);
  const result = ready
    ? 'Условие выполнено. Запускаем действия.'
    : 'Условие пока не выполнено. Ожидаем изменения отслеживаемого поля.';
  record(run, node.id, `${node.title} · ${rule}. ${details.join(', ')}. ${result}`);
  if (!ready) {
    run.pending.push({
      id: `pending-${++run.sequence}`,
      nodeId: node.id,
      token,
      kind: 'automation',
      message: `«${node.title}» ожидает изменения поля.`,
    });
  }
  return ready;
}
function applyAction(run: Simulation, node: AutomationNode, token?: Token) {
  const config = node.config;
  if (config.action === 'stage-transition' || (config.action === 'set-field' && config.field === 'stage')) {
    const target = (config.action === 'stage-transition' ? config.stageId : config.value) ?? '';
    const source = run.lead.stageId;
    if (source !== target && run.context.stages?.some(stage => stage.id === target && stage.rejectionStage)
      && (!config.rejectionReason?.trim() || config.rejectionReason.trim().length > 512)) {
      throw new Error('Укажите причину отказа до 512 символов.');
    }
    const message = transition(run, target);
    if (source !== target) (run.effects ??= []).push({ id: `effect-${++run.sequence}`, nodeId: node.id, config: structuredClone(config) });
    return message;
  }
  const effect: RuntimeEffect = { id: `effect-${++run.sequence}`, nodeId: node.id, config: structuredClone(config) };
  (run.effects ??= []).push(effect);
  switch (config.action) {
    case 'set-field':
      changeField(run, config.field!, config.typedValue !== undefined ? config.typedValue : config.field === 'age' ? Number(config.value) : (config.value ?? ''));
      return `Поле «${fieldTitle(run, config.field!)}» = ${String(config.typedValue ?? config.value ?? '')}`;
    case 'assign-owner':
      changeField(run, 'owner', config.owner!);
      return `Ответственный — ${config.owner}`;
    case 'task':
      effect.taskCreatedAt = run.clock;
      effect.config.deadline = taskDeadline(config, run.clock);
      run.lead.tasks.push(config.subject || config.message!);
      if (config.waitForTask && token) run.pending.push({ id: effect.id, nodeId: node.id, token: structuredClone(token), kind: 'task', message: `Ожидание завершения задачи «${config.subject || config.message}»` });
      return `Создана задача — ${config.subject || config.message}`;
    case 'notify':
      run.lead.notifications.push(config.message!);
      return `Уведомление — ${config.message}`;
    default:
      throw new Error('Неизвестное действие.');
  }
}
function executeAction(run: Simulation, node: AutomationNode, retry: Token, continuation: Token, creationReady: boolean) {
  const { config } = node;
  if (config.action === 'task' && !creationReady && config.taskCreation && config.taskCreation.mode !== 'immediate') {
    const due = scheduledTime(config.taskCreation, run.clock);
    if (due !== undefined && due > run.clock) {
      const message = `Создание задачи «${config.subject || config.message}» запланировано на ${new Date(due).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} (МСК).`;
      run.pending.push({ id: `pending-${++run.sequence}`, nodeId: node.id, token: retry, kind: 'duration', due, resumeAction: true, message });
      return { message, waiting: 'creation' as const };
    }
  }
  return { message: applyAction(run, node, continuation), waiting: config.action === 'task' && config.waitForTask ? 'completion' as const : null };
}

export function stepSimulation(previous: Simulation, stageModel?: StageModel): Simulation {
  if (previous.status !== 'running') return previous;
  const run = structuredClone(previous);
  if (stageModel) {
    run.stageIds = stageModel.stages.map(stage => stage.id);
    run.context.stages = stageModel.stages;
    run.context.stageGraph = stageModel.graph;
  }
  const token = run.queue.shift();
  if (!token) {
    status(run);
    return run;
  }
  const creationReady = !!token.taskCreationReady;
  delete token.taskCreationReady;
  const node = run.process.nodes.find((item) => item.id === token.nodeId);
  if (!node || run.log.length >= 500) {
    run.status = 'error';
    record(run, token.nodeId, 'Выполнение остановлено — отсутствует блок или превышен лимит 500 шагов.');
    return run;
  }
  run.activeNodeId = node.id;
  const edges = run.process.edges.filter((edge) => edge.source === node.id);
  let selected = edges;
  let message = node.title;
  const input = structuredClone(run.lead);
  try {
    switch (executionKind(node.kind)) {
      case 'lead': {
        if (entryNodes(run.process)[0]?.id === node.id && node.config.activation && !token.activationState && !run.context.transferred && !eventMatchesActivation(node.config.activation, run.event, run.context.fields)) {
          run.status = 'stopped'; run.queue = []; record(run, node.id, 'Событие не соответствует триггеру. Процесс не запущен.'); return run;
        }
        if (!activationReady(run, node, token)) {
          const activation = node.config.activation!;
          const field = (run.context.fields ?? fields).find(item => item.value === activation.field);
          waitOnNode(run, node, token, activation.event === 'field-changed'
            ? `Ожидаем: «${fieldTitle(run, activation.field ?? '')}» — ${activation.fieldCondition
              ? `изменение по условию «${activationOperatorLabel(activation, field)}»`
              : activation.fieldMode === 'filled' ? 'поле заполнено' : `следующее изменение; исходное значение: ${describeFieldValue(field, token.activationState?.initialValue)}`}`
            : 'Ожидаем подходящего перехода между этапами.');
          return run;
        }
        // Freeze matching groups for this visit; a resumed task continues with
        // the next action even when earlier actions changed condition fields.
        let progress = token.leadStep;
        if (!progress) {
          const matching = (node.config.groups ?? []).filter(group => {
            const matches = !group.condition?.children.length || evaluate(group.condition, run.lead, run.context.fields);
            record(run, node.id, `Группа «${group.title}»: ${matches ? 'подходит' : 'условия не выполнены'}. Проверка: ${group.condition ? conditionDetails(run, group.condition) : 'без условий'}`);
            return matches;
          });
          progress = { groupIds: (node.config.groupMode === 'all' ? matching : matching.slice(0, 1)).map(group => group.id), groupIndex: 0, actionIndex: 0 };
        }
        if (!progress.groupIds.length) {
          if (node.config.onNoMatch === 'wait') {
            waitOnNode(run, node, token, 'Ни одна группа не подошла. Ожидаем выполнения условий; первоначальный триггер уже принят.');
            return run;
          }
          selected = edges.filter(edge => outputBranch(node, edge.branch) === 'default');
          message = 'Ни одна группа не подошла. Выход «Иначе».';
          break;
        }
        const groups = progress.groupIds.map(id => {
          const group = node.config.groups?.find(group => group.id === id);
          if (!group) throw new Error('Группа продолжения удалена.');
          return group;
        });
        for (let groupIndex = progress.groupIndex; groupIndex < groups.length; groupIndex++) {
          const group = groups[groupIndex];
          for (let index = groupIndex === progress.groupIndex ? progress.actionIndex : 0; index < group.actions.length; index++) {
            const action = group.actions[index];
            const retry = { ...token, leadStep: { groupIds: progress.groupIds, groupIndex, actionIndex: index } };
            const continuation = { ...retry, leadStep: { ...retry.leadStep, actionIndex: index + 1 } };
            const result = executeAction(run, { ...node, config: action }, retry, continuation,
              creationReady && groupIndex === progress.groupIndex && index === progress.actionIndex);
            record(run, node.id, `${group.title} · действие ${index + 1}. ${result.message}`);
            if (result.waiting) {
              status(run);
              return run;
            }
          }
        }
        selected = edges.filter(edge => groups.some(group => group.outputPortId ? edge.branch === group.outputPortId : group.outputId === outputBranch(node, edge.branch)));
        delete token.leadStep;
        message = `Выполнены группы: ${groups.map(group => group.title).join(', ')}. Продолжаем по их выходам.`;
        break;
      }
      case 'trigger': {
        if (!(run.context.transferred && entryNodes(run.process)[0]?.id === node.id) && !matchesTrigger(run, node.config)) {
          message = 'Событие не соответствует триггеру. Процесс не запущен.';
          selected = [];
          run.status = 'stopped';
          run.queue = [];
        } else message = run.event.kind === 'stage-changed'
          ? `Смена этапа: «${stageTitle(run, run.event.fromStageId ?? '')}» → «${stageTitle(run, run.event.toStageId ?? '')}». Источник: ${run.event.source === 'automation' ? 'автоматизация' : run.event.source === 'manual' ? 'ручное изменение' : 'не указан'}${run.event.sourceRunId ? ` · запуск ${run.event.sourceRunId} · нода ${run.event.sourceNodeId}` : ''}.`
          : 'Событие запуска принято.';
        break;
      }
      case 'automation': {
        const visitKey = JSON.stringify([node.id, run.stageVisit]);
        const pendingKey = JSON.stringify([node.id, token.automationVisit]);
        const resuming = token.automationStep !== undefined;
        if (!resuming && (run.fired.has(visitKey) || run.fired.has(pendingKey))) {
          message = `«${node.title}» уже выполнена при этом прохождении этапа.`;
          break;
        }
        const stateBased = !!node.config.triggerMode;
        const outsideSourceStage = stateBased && entryNodes(run.process)[0].id === node.id
          && run.process.sourceStageId && run.process.sourceStageId !== run.lead.stageId;
        if (!resuming && (outsideSourceStage || (!stateBased && !run.context.transferred && !node.config.triggers?.some((trigger) => matchesTrigger(run, trigger))))) {
          run.status = 'stopped';
          run.queue = [];
          selected = [];
          message = outsideSourceStage ? 'Лид находится вне этапа запуска.' : 'Ни один триггер не соответствует событию.';
          break;
        }
        if (!resuming && stateBased && !checkFields(run, node, token)) {
          status(run);
          return run;
        }
        if (!resuming && !stateBased) record(run, node.id, 'Сработал один из триггеров автоматизации.');
        run.fired.add(visitKey);
        if (token.automationVisit !== undefined) run.fired.add(pendingKey);
        const actions = node.config.actions ?? [];
        for (let index = token.automationStep ?? 0; index < actions.length; index++) {
          const action = actions[index];
          try {
            const result = executeAction(run, { ...node, kind: 'action', config: action },
              { ...token, automationStep: index }, { ...token, automationStep: index + 1 },
              creationReady && index === (token.automationStep ?? 0));
            record(run, node.id, `Действие ${index + 1}. ${result.message}`);
            if (result.waiting) {
              status(run);
              return run;
            }
          } catch (cause) {
            throw new Error(`Действие ${index + 1}. ${(cause as Error).message} Последующие действия не выполнены.`);
          }
        }
        delete token.automationStep;
        message = 'Все действия автоматизации выполнены.';
        break;
      }
      case 'condition': {
        const result = evaluate(node.config.condition!, run.lead, run.context.fields);
        selected = edges.filter((edge) => outputBranch(node, edge.branch) === String(result));
        const describe = (group: ConditionGroup): string => group.children.map(rule => {
          if (rule.type === 'group') return `(${describe(rule)})`;
          const field = (run.context.fields ?? fields).find(field => field.value === rule.field);
          const actual = rule.field === 'stage' ? stageTitle(run, run.lead.stageId) : describeFieldValue(field, run.lead.fields[rule.field]);
          const target = rule.field === 'stage' ? stageTitle(run, rule.value) : describeFieldValue(field, field?.type === 'boolean' ? rule.value === 'true' : rule.operator === 'in' ? rule.value.split(',').map(value => value.trim()) : rule.value);
          return `«${fieldTitle(run, rule.field)}»: ${actual} · ${operators.find(operator => operator.value === rule.operator)?.label}${['filled', 'empty'].includes(rule.operator) ? '' : ` ${target}`}`;
        }).join(group.mode === 'and' ? ' И ' : ' ИЛИ ');
        message = `Результат условия — ${result ? 'Да' : 'Нет'} · ${describe(node.config.condition!)} · выход «${result ? 'Да' : 'Нет'}»`;
        break;
      }
      case 'switch': {
        const value = node.config.field === 'stage' ? run.lead.stageId : run.lead.fields[node.config.field!];
        const branch = node.config.cases!.find((item) => item.value === String(value))?.id ?? 'default';
        selected = edges.filter((edge) => outputBranch(node, edge.branch) === branch);
        message = `Вариант — ${node.config.cases!.find((item) => item.id === branch)?.title ?? 'Иначе'}`;
        break;
      }
      case 'action': {
        const result = executeAction(run, node, token, token, creationReady);
        message = result.message;
        if (result.waiting === 'creation') {
          record(run, node.id, message);
          status(run);
          return run;
        }
        if (result.waiting === 'completion') selected = [];
        break;
      }
      case 'stage-transition':
        message = applyAction(run, { ...node, config: { ...node.config, action: 'stage-transition' } }, token);
        break;
      case 'wait-field': {
        const value = run.lead.fields[node.config.field!];
        const field = (run.context.fields ?? fields).find(field => field.value === node.config.field);
        if (node.config.fieldWaitMode === 'changed' || !fieldWaitReady(node.config, value, undefined, field)) {
          run.pending.push({ id: `pending-${++run.sequence}`, nodeId: node.id, token, kind: 'field', initialFieldValue: structuredClone(value), message: fieldWaitDescription(node.config, field) });
          record(run, node.id, run.pending.at(-1)!.message); status(run); return run;
        }
        message = `Условие ожидания выполнено при входе: «${fieldTitle(run, node.config.field!)}» = ${describeFieldValue(field, value)}. Продолжаем поток.`;
        break;
      }
      case 'parallel-split': {
        const group = `fork-${++run.sequence}`;
        for (const edge of edges) {
          const frame = { group, joinId: node.config.joinId!, expected: edges.length, branch: edge.id };
          follow(run, { ...token, frames: [...token.frames, frame] }, [edge]);
        }
        selected = [];
        message = `Запущены параллельные ветки — ${edges.length}`;
        break;
      }
      case 'parallel-join': {
        const frame = token.frames.at(-1);
        if (!frame || frame.joinId !== node.id)
          throw new Error('Объединение достигнуто без соответствующего разветвления.');
        const arrivals = run.arrivals[frame.group] ?? [];
        if (run.releasedJoins?.includes(frame.group)) { selected = []; message = 'Поздняя ветка завершена; слияние уже продолжило поток.'; break; }
        if (arrivals.includes(frame.branch))
          throw new Error('Параллельная ветка пришла на объединение повторно.');
        arrivals.push(frame.branch);
        const branch = run.process.edges.find(edge => edge.id === frame.branch);
        const branchTitle = branch?.title || run.process.nodes.find(node => node.id === branch?.target)?.title || frame.branch;
        message = `Слияние ${node.config.joinMode === 'or' ? 'ИЛИ' : 'И'} · поступила ветка «${branchTitle}» · ${arrivals.length} из ${frame.expected}`;
        if (arrivals.length === frame.expected || node.config.joinMode === 'or') {
          delete run.arrivals[frame.group];
          (run.releasedJoins ??= []).push(frame.group);
          token.frames.pop();
          message += node.config.joinMode === 'or' ? '. Продолжаем один раз; остальные запущенные ветки продолжают выполняться.' : '. Все ожидаемые ветки поступили. Продолжаем один раз.';
        } else {
          run.arrivals[frame.group] = arrivals;
          selected = [];
          message += '. Ожидаем остальные ветки.';
        }
        break;
      }
      case 'wait':
      case 'approval': {
        if (node.kind === 'wait' && node.config.waitMode === 'condition') {
          if (evaluate(node.config.condition!, run.lead, run.context.fields)) {
            message = 'Условие ожидания уже выполнено. Продолжаем.';
            break;
          }
          run.pending.push({ id: `pending-${++run.sequence}`, nodeId: node.id, token, kind: 'condition', message: 'Ожидание выполнения условия' });
          selected = [];
          message = 'Ожидание выполнения условия';
          break;
        }
        if (node.kind === 'wait' && node.config.waitMode === 'date' && Date.parse(node.config.scheduledAt!) <= run.clock) {
          message = 'Дата ожидания наступила. Продолжаем.';
          break;
        }
        const kind = node.kind === 'approval' ? 'approval' : node.config.waitMode!;
        run.pending.push({
          id: `pending-${++run.sequence}`,
          nodeId: node.id,
          token,
          kind: kind === 'date' ? 'duration' : kind as Pending['kind'],
          due: kind === 'date' ? Date.parse(node.config.scheduledAt!) : kind === 'duration' ? run.clock + waitDurationSeconds(node.config)! * 1000 : undefined,
          event: node.config.event,
          message:
            node.kind === 'approval'
              ? `${node.config.owner} — ${node.config.message}`
              : kind === 'date' ? `Ожидание до ${new Date(node.config.scheduledAt!).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}` : kind === 'duration'
                ? `Ожидание ${formatWaitDuration(node.config)}`
                : `Ожидание события «${eventOptions.find((option) => option.value === node.config.event)?.label}»`,
        });
        selected = [];
        message = run.pending.at(-1)!.message;
        break;
      }
      case 'end':
        if (token.frames.length) throw new Error('Параллельная ветка завершилась до объединения.');
        if (node.config.finishMode && node.config.finishMode !== 'end') {
          (run.effects ??= []).push({ id: `effect-${++run.sequence}`, nodeId: node.id, config: structuredClone(node.config) });
          message = node.config.finishMode === 'funnel' ? 'Лид передан в другую воронку.' : 'Управление передано в другой процесс.';
        } else message = 'Ветка процесса завершена.';
        break;
    }
    run.completedNodes.push(node.id);
    follow(run, token, selected);
    record(run, node.id, message);
    run.log.at(-1)!.input = input;
    status(run);
    if (run.status === 'error') record(run, node.id, 'Остались незавершённые параллельные ветки.');
  } catch (cause) {
    run.status = 'error';
    record(run, node.id, (cause as Error).message);
  }
  return run;
}
export function resumePending(
  previous: Simulation,
  pendingId: string,
  decision: 'approved' | 'rejected' | 'continue',
): Simulation {
  if (!['waiting', 'running'].includes(previous.status)) return previous;
  const run = structuredClone(previous);
  const pending = run.pending.find((item) => item.id === pendingId);
  if (!pending || ['automation', 'field', 'condition', 'node'].includes(pending.kind)) return previous;
  if ((pending.kind === 'approval') === (decision === 'continue')) return previous;
  run.pending = run.pending.filter((item) => item.id !== pendingId);
  if (pending.due) run.clock = Math.max(run.clock, pending.due);
  const edges = run.process.edges.filter(
    (edge) => edge.source === pending.nodeId && (pending.kind !== 'approval' || outputBranch(run.process.nodes.find(node => node.id === pending.nodeId)!, edge.branch) === decision),
  );
  if (pending.resumeAction) run.queue.push({ ...pending.token, taskCreationReady: true });
  else if (pending.kind === 'task' && (pending.token.leadStep || pending.token.automationStep !== undefined)) run.queue.push(pending.token);
  else follow(run, pending.token, edges);
  run.activeNodeId = pending.nodeId;
  record(
    run,
    pending.nodeId,
    pending.kind === 'approval'
      ? `Решение — ${decision === 'approved' ? 'Согласовано' : 'Отклонено'}`
      : pending.kind === 'task' ? 'Задача завершена.' : pending.kind === 'duration'
        ? pending.resumeAction ? 'Наступило время создания задачи.' : 'Время ожидания истекло. Продолжаем выполнение.'
        : `Тестовое событие «${eventOptions.find((option) => option.value === pending.event)?.label}» получено.`,
  );
  status(run);
  return run;
}
function wakeFieldChecks(run: Simulation, field: string, event?: SimulationEvent) {
  run.pending = run.pending.filter((item) => {
    if (!['automation', 'field', 'condition', 'node'].includes(item.kind)) return true;
    const node = run.process.nodes.find((node) => node.id === item.nodeId);
    if (item.kind === 'node') {
      if (!node || !activationReady(run, node, item.token, event)) return true;
      if (node.config.onNoMatch === 'wait' && !(node.config.groups ?? []).some(group => !group.condition?.children.length || evaluate(group.condition, run.lead, run.context.fields))) return true;
      run.queue.push(item.token);
      record(run, node.id, 'Ожидание завершено. Перепроверяем группы и выполняем действия в том же запуске.');
      return false;
    }
    if (item.kind === 'condition') {
      if (!node || !evaluate(node.config.condition!, run.lead, run.context.fields)) return true;
      follow(run, item.token, run.process.edges.filter(edge => edge.source === node.id));
      run.completedNodes.push(node.id);
      record(run, node.id, 'Условие ожидания выполнено. Продолжаем тот же запуск.');
      return false;
    }
    if (!node || !(item.kind === 'field' ? node.config.field === field : node.config.triggers?.some((trigger) => trigger.field === field))) return true;
    if (item.kind === 'field') {
      const value = run.lead.fields[field];
      const definition = (run.context.fields ?? fields).find(item => item.value === field);
      if (!fieldWaitReady(node.config, value, item.initialFieldValue, definition)) return true;
      follow(run, item.token, run.process.edges.filter(edge => edge.source === node.id));
      run.completedNodes.push(node.id);
      record(run, node.id, `Ожидание завершено: «${fieldTitle(run, field)}» = ${describeFieldValue(definition, value)}. Продолжаем тот же запуск по выходу «Далее».`);
      return false;
    }
    run.queue.push(item.token);
    return false;
  });
}
export function updateSimulationStage(previous: Simulation, stageId: string): Simulation {
  if (previous.lead.stageId === stageId || !['running', 'waiting'].includes(previous.status)) return previous;
  const run = structuredClone(previous);
  changeStage(run, stageId);
  status(run);
  return run;
}
function changeField(run: Simulation, field: string, value: Value) {
  if (sameFieldValue(run.lead.fields[field], value, (run.context.fields ?? fields).find(item => item.value === field))) return;
  const oldValue = structuredClone(run.lead.fields[field]);
  run.lead.fields[field] = value;
  wakeFieldChecks(run, field, { kind: 'field-changed', field, oldValue, newValue: value, at: new Date(run.clock).toISOString() });
}
export function updateSimulationField(previous: Simulation, field: string, value: Value): Simulation {
  if (['error', 'stopped'].includes(previous.status) || field === 'stage' || sameFieldValue(previous.lead.fields[field], value, (previous.context.fields ?? fields).find(item => item.value === field)))
    return previous;
  const run = structuredClone(previous);
  changeField(run, field, value);
  status(run);
  return run;
}
export function stopSimulation(previous: Simulation): Simulation {
  return { ...previous, status: 'stopped', queue: [], pending: [], activeNodeId: undefined };
}

export function joinProgress(run: Pick<Simulation, 'queue' | 'pending' | 'arrivals' | 'releasedJoins'>, nodeId: string): string {
  const frames = [...run.queue.flatMap(token => token.frames), ...run.pending.flatMap(item => item.token.frames)];
  const frame = frames.find(frame => frame.joinId === nodeId && !run.releasedJoins?.includes(frame.group));
  return frame ? `Поступило веток: ${run.arrivals[frame.group]?.length ?? 0} из ${frame.expected}` : '';
}

function matchesTrigger(run: Simulation, trigger: Omit<TriggerConfig, 'id'>): boolean {
  const fieldMatches =
    !['field-changed', 'field-filled'].includes(trigger.event ?? '') || trigger.field === run.event.field;
  const value = trigger.field === 'stage' ? run.lead.stageId : run.lead.fields[trigger.field ?? ''];
  return (
    (!run.process.sourceStageId || run.process.sourceStageId === run.lead.stageId) &&
    trigger.event === run.event.kind &&
    fieldMatches &&
    (trigger.event !== 'field-filled' || present(value)) &&
    (trigger.event !== 'stage-changed' || ((!('fromStageId' in trigger) || !trigger.fromStageId || trigger.fromStageId === run.event.fromStageId) && (!('stageId' in trigger) || !trigger.stageId || trigger.stageId === run.event.toStageId))) &&
    (trigger.event !== 'time' || run.clock >= Date.parse(trigger.scheduledAt ?? ''))
  );
}
