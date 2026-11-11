import {
  eventOptions,
  entryNodes,
  fields,
  triggerModes,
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
import type { StageDefinition } from '../hrm/model.ts';

type Frame = { group: string; joinId: string; branch: string; expected: number };
export type Token = { nodeId: string; frames: Frame[]; automationVisit?: number };
export type Pending = {
  id: string;
  nodeId: string;
  token: Token;
  kind: 'duration' | 'event' | 'approval' | 'automation';
  due?: number;
  event?: string;
  message: string;
};
export type LogEntry = { step: number; nodeId: string; message: string; time: number; lead: TestLead };
type SimulationContext = {
  stages?: StageDefinition[];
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
};
export function evaluate(group: ConditionGroup, lead: TestLead): boolean {
  const results = group.children.map((rule) => {
    if (rule.type === 'group') return evaluate(rule, lead);
    const actual = rule.field === 'stage' ? lead.stageId : lead.fields[rule.field];
    const value = String(actual ?? '');
    switch (rule.operator) {
      case 'filled':
        return value.trim().length > 0;
      case 'empty':
        return !value.trim();
      case 'eq':
        return value === rule.value;
      case 'neq':
        return value !== rule.value;
      case 'contains':
        return value.toLowerCase().includes(rule.value.toLowerCase());
      case 'gt':
        return value.trim() !== '' && Number(value) > Number(rule.value);
      case 'lt':
        return value.trim() !== '' && Number(value) < Number(rule.value);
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
  run.lead.stageId = stageId;
  run.stageVisit++;
  wakeFieldChecks(run, 'stage');
}
function stageTitle(run: Simulation, id: string) {
  return run.context.stages?.find((stage) => stage.id === id)?.title ?? id;
}
function fieldTitle(run: Simulation, id: string) {
  return (run.context.fields ?? fields).find((field) => field.value === id)?.label ?? id;
}
function fieldFilled(lead: TestLead, field: string) {
  return String((field === 'stage' ? lead.stageId : lead.fields[field]) ?? '').trim().length > 0;
}
function transition(run: Simulation, targetId: string) {
  const sourceId = run.lead.stageId;
  if (!run.stageIds.includes(sourceId) || !run.stageIds.includes(targetId))
    throw new Error('Исходный или целевой этап отсутствует в текущей воронке.');
  const target = stageTitle(run, targetId);
  if (targetId === sourceId) throw new Error(`Лид уже находится на этапе «${target}».`);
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
function applyAction(run: Simulation, node: AutomationNode) {
  const config = node.config;
  switch (config.action) {
    case 'set-field':
      if (config.field === 'stage') changeStage(run, config.value!);
      else changeField(run, config.field!, config.field === 'age' ? Number(config.value) : (config.value ?? ''));
      return config.field === 'stage'
        ? 'Поле «Этап» изменено.'
        : `Поле «${fields.find((field) => field.value === config.field)?.label}» = ${config.value ?? ''}`;
    case 'assign-owner':
      changeField(run, 'owner', config.owner!);
      return `Ответственный — ${config.owner}`;
    case 'stage-transition':
      changeStage(run, config.stageId!);
      return 'Лид переведён на целевой этап.';
    case 'task':
      run.lead.tasks.push(config.message!);
      return `Создана демо-задача — ${config.message}`;
    case 'notify':
      run.lead.notifications.push(config.message!);
      return `Демо-уведомление — ${config.message}`;
    default:
      throw new Error('Неизвестное действие.');
  }
}
export function stepSimulation(previous: Simulation): Simulation {
  if (previous.status !== 'running') return previous;
  const run = structuredClone(previous);
  const token = run.queue.shift();
  if (!token) {
    status(run);
    return run;
  }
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
  try {
    switch (node.kind) {
      case 'trigger': {
        if (!matchesTrigger(run, node.config)) {
          message = 'Событие не соответствует триггеру. Процесс не запущен.';
          selected = [];
          run.status = 'stopped';
          run.queue = [];
        } else message = 'Событие запуска принято.';
        break;
      }
      case 'automation': {
        const visitKey = JSON.stringify([node.id, run.stageVisit]);
        const pendingKey = JSON.stringify([node.id, token.automationVisit]);
        if (run.fired.has(visitKey) || run.fired.has(pendingKey)) {
          message = `«${node.title}» уже выполнена при этом прохождении этапа.`;
          break;
        }
        const stateBased = !!node.config.triggerMode;
        const outsideSourceStage = stateBased && entryNodes(run.process)[0].id === node.id
          && run.process.sourceStageId && run.process.sourceStageId !== run.lead.stageId;
        if (outsideSourceStage || (!stateBased && !node.config.triggers?.some((trigger) => matchesTrigger(run, trigger)))) {
          run.status = 'stopped';
          run.queue = [];
          selected = [];
          message = outsideSourceStage ? 'Лид находится вне этапа запуска.' : 'Ни один триггер не соответствует событию.';
          break;
        }
        if (stateBased && !checkFields(run, node, token)) {
          status(run);
          return run;
        }
        if (!stateBased) record(run, node.id, 'Сработал один из триггеров автоматизации.');
        run.fired.add(visitKey);
        if (token.automationVisit !== undefined) run.fired.add(pendingKey);
        for (const [index, action] of (node.config.actions ?? []).entries()) {
          try {
            const result = stateBased && action.action === 'stage-transition'
              ? transition(run, action.stageId!)
              : applyAction(run, { ...node, kind: 'action', config: action });
            record(run, node.id, `Действие ${index + 1}. ${result}`);
          } catch (cause) {
            throw new Error(`Действие ${index + 1}. ${(cause as Error).message} Последующие действия не выполнены.`);
          }
        }
        message = 'Все действия автоматизации выполнены.';
        break;
      }
      case 'condition': {
        const result = evaluate(node.config.condition!, run.lead);
        selected = edges.filter((edge) => edge.branch === String(result));
        message = `Результат условия — ${result ? 'Да' : 'Нет'}`;
        break;
      }
      case 'switch': {
        const value = node.config.field === 'stage' ? run.lead.stageId : run.lead.fields[node.config.field!];
        const branch = node.config.cases!.find((item) => item.value === String(value))?.id ?? 'default';
        selected = edges.filter((edge) => edge.branch === branch);
        message = `Вариант — ${node.config.cases!.find((item) => item.id === branch)?.title ?? 'Иначе'}`;
        break;
      }
      case 'action':
        message = applyAction(run, node);
        break;
      case 'stage-transition':
        changeStage(run, node.config.stageId!);
        message = 'Лид переведён на целевой этап.';
        break;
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
        if (arrivals.includes(frame.branch))
          throw new Error('Параллельная ветка пришла на объединение повторно.');
        arrivals.push(frame.branch);
        message = `Объединение веток — ${arrivals.length} из ${frame.expected}`;
        if (arrivals.length === frame.expected) {
          delete run.arrivals[frame.group];
          token.frames.pop();
        } else {
          run.arrivals[frame.group] = arrivals;
          selected = [];
        }
        break;
      }
      case 'wait':
      case 'approval': {
        const kind = node.kind === 'approval' ? 'approval' : node.config.waitMode!;
        run.pending.push({
          id: `pending-${++run.sequence}`,
          nodeId: node.id,
          token,
          kind,
          due: kind === 'duration' ? run.clock + node.config.minutes! * 60000 : undefined,
          event: node.config.event,
          message:
            node.kind === 'approval'
              ? `${node.config.owner} — ${node.config.message}`
              : kind === 'duration'
                ? `Ожидание ${node.config.minutes} мин.`
                : `Ожидание события «${eventOptions.find((option) => option.value === node.config.event)?.label}»`,
        });
        selected = [];
        message = run.pending.at(-1)!.message;
        break;
      }
      case 'end':
        if (token.frames.length) throw new Error('Параллельная ветка завершилась до объединения.');
        message = 'Ветка процесса завершена.';
        break;
    }
    run.completedNodes.push(node.id);
    follow(run, token, selected);
    record(run, node.id, message);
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
  if (!pending || pending.kind === 'automation') return previous;
  if ((pending.kind === 'approval') === (decision === 'continue')) return previous;
  run.pending = run.pending.filter((item) => item.id !== pendingId);
  if (pending.due) run.clock = Math.max(run.clock, pending.due);
  const edges = run.process.edges.filter(
    (edge) => edge.source === pending.nodeId && (pending.kind !== 'approval' || edge.branch === decision),
  );
  follow(run, pending.token, edges);
  run.activeNodeId = pending.nodeId;
  record(
    run,
    pending.nodeId,
    pending.kind === 'approval'
      ? `Решение — ${decision === 'approved' ? 'Согласовано' : 'Отклонено'}`
      : pending.kind === 'duration'
        ? 'Виртуальное время перемотано. Ожидание завершено.'
        : `Тестовое событие «${eventOptions.find((option) => option.value === pending.event)?.label}» получено.`,
  );
  status(run);
  return run;
}
function wakeFieldChecks(run: Simulation, field: string) {
  run.pending = run.pending.filter((item) => {
    if (item.kind !== 'automation') return true;
    const node = run.process.nodes.find((node) => node.id === item.nodeId);
    if (!node?.config.triggers?.some((trigger) => trigger.field === field)) return true;
    run.queue.push(item.token);
    return false;
  });
}
function changeField(run: Simulation, field: string, value: Value) {
  if (run.lead.fields[field] === value) return;
  run.lead.fields[field] = value;
  wakeFieldChecks(run, field);
}
export function updateSimulationField(previous: Simulation, field: string, value: Value): Simulation {
  if (['error', 'stopped'].includes(previous.status) || field === 'stage' || previous.lead.fields[field] === value)
    return previous;
  const run = structuredClone(previous);
  changeField(run, field, value);
  status(run);
  return run;
}
export function stopSimulation(previous: Simulation): Simulation {
  return { ...previous, status: 'stopped', queue: [], pending: [], activeNodeId: undefined };
}

function matchesTrigger(run: Simulation, trigger: Omit<TriggerConfig, 'id'>): boolean {
  const fieldMatches =
    !['field-changed', 'field-filled'].includes(trigger.event ?? '') || trigger.field === run.event.field;
  const value = trigger.field === 'stage' ? run.lead.stageId : run.lead.fields[trigger.field ?? ''];
  return (
    (!run.process.sourceStageId || run.process.sourceStageId === run.lead.stageId) &&
    trigger.event === run.event.kind &&
    fieldMatches &&
    (trigger.event !== 'field-filled' || String(value ?? '').trim().length > 0) &&
    (trigger.event !== 'time' || run.clock >= Date.parse(trigger.scheduledAt ?? ''))
  );
}
