import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNode, type Automation, type ConditionGroup, type Operator, type TestLead } from '../../../../lib/automation/model.ts';
import { conditionEntryMatches } from '../../../../lib/automation/standard-node.ts';
import { evaluate, startSimulation, stepSimulation, updateSimulationField, updateSimulationStage, type Simulation } from '../../../../lib/automation/runtime.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import { migrateLegacy } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { setField } from '../../../../lib/hrm/commands.ts';
import { createCustomField } from '../../../../lib/hrm/custom-fields.ts';
import { applyLeadAction } from '../../../../components/design-lab/lead-model.ts';
import { reconcileAutomations } from '../../../../lib/automation/live.ts';
import { publishAutomation } from '../../../../lib/automation/storage.ts';
import { REVIEW_FUNNEL, SUITABLE_FIELD, RESULT_FIELD } from '../../../../lib/automation/candidate-review.ts';

const at = '2026-11-16T09:00:00.000Z';
const event = { kind: 'lead-created' as const, field: '', at };
const notice = { id: 'notice', action: 'notify' as const, subject: 'Готово', message: 'Выполнено', recipient: 'HR' };
function rule(field: string, operator: Operator, value = ''): ConditionGroup {
  return { id: 'condition', type: 'group', mode: 'and', children: [{ id: 'rule', type: 'rule', field, operator, value }] };
}
function lead(fields: Record<string, unknown> = {}, stageId = 'new'): TestLead {
  return { id: 'test', name: 'Тест', fields: { status: 'Новый', phone: '', ...fields }, stageId, tasks: [], notifications: [] };
}
function graph(options: { condition?: ConditionGroup; onNoMatch?: 'else' | 'wait'; fallback?: boolean; activation?: { event: 'field-changed'; field: string; fieldMode: 'changed' }; actionNode?: boolean; entryActions?: typeof notice[] } = {}): Automation {
  const entry = createNode('lead', { x: 0, y: 0 });
  entry.id = 'entry'; entry.title = 'Условие'; entry.inputs = [];
  entry.config = {
    standard: true, groupMode: 'first', onNoMatch: options.onNoMatch ?? 'wait', fallbackEnabled: options.fallback ?? false,
    ...(options.activation ? { activation: options.activation } : {}),
    groups: [{ id: 'group', title: 'Далее', outputId: 'next', condition: options.condition, actions: options.actionNode ? [] : options.entryActions ?? [notice] }],
  };
  const end = createNode('end', { x: 640, y: 0 }); end.id = 'end';
  const nodes = [entry, end];
  const edges: Automation['edges'] = [];
  if (options.actionNode) {
    const action = createNode('lead', { x: 320, y: 0 });
    action.id = 'action'; action.title = 'Действие';
    action.config = { standard: true, groupMode: 'first', onNoMatch: 'else', fallbackEnabled: false, groups: [{ id: 'action-group', title: 'Далее', outputId: 'done', actions: [notice] }] };
    nodes.splice(1, 0, action);
    edges.push({ id: 'to-action', source: entry.id, target: action.id, branch: 'next', title: '' }, { id: 'to-end', source: action.id, target: end.id, branch: 'done', title: '' });
  } else edges.push({ id: 'to-end', source: entry.id, target: end.id, branch: 'next', title: '' });
  if (options.fallback) edges.push({ id: 'else', source: entry.id, target: end.id, branch: 'default', title: '' });
  return { id: 'simple', name: 'Простое условие', version: 1, entryNodeId: entry.id, nodes, edges, viewport: { x: 0, y: 0, zoom: 1 } };
}
function drain(run: Simulation) { for (let i = 0; i < 30 && run.status === 'running'; i++) run = stepSimulation(run); return run; }
function simulate(process: Automation, value = lead(), stages = ['new', 'done']) { return drain(startSimulation(process, value, event, stages)); }

test('условие без триггера — допустимая точка запуска; пустой нод по-прежнему нет', () => {
  const ready = graph({ condition: rule('status', 'eq', 'Готов') });
  assert.deepEqual(validateAutomation(ready, ['new', 'done']), []);
  assert.equal(ready.nodes[0].config.activation, undefined);
  const empty = graph({ entryActions: [] });
  assert.ok(validateAutomation(empty, ['new', 'done']).some(issue => issue.message.includes('триггер')));
});

test('условие совпало при входе — действие выполняется сразу', () => {
  const run = simulate(graph({ condition: rule('status', 'eq', 'Готов') }), lead({ status: 'Готов' }));
  assert.equal(run.status, 'completed');
  assert.deepEqual(run.lead.notifications, ['Выполнено']);
  assert.equal(run.pending.length, 0);
});

test('условие не совпало: ждём, чужое поле не запускает действие, подходящее изменение поля запускает', () => {
  const process = graph({ condition: rule('status', 'eq', 'Готов') });
  let run = simulate(process);
  assert.equal(run.status, 'waiting');
  assert.equal(run.lead.notifications.length, 0);
  run = drain(updateSimulationField(run, 'phone', '123'));
  assert.equal(run.status, 'waiting');
  assert.equal(run.lead.notifications.length, 0);
  run = drain(updateSimulationField(run, 'status', 'Готов'));
  assert.equal(run.status, 'completed');
  assert.deepEqual(run.lead.notifications, ['Выполнено']);
});

test('условие этапа ждёт смену этапа и не принимает изменение другого поля', () => {
  const process = graph({ condition: rule('stage', 'eq', 'done') });
  let run = simulate(process);
  assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'status', 'Готов'));
  assert.equal(run.status, 'waiting');
  run = drain(updateSimulationStage(run, 'done'));
  assert.equal(run.status, 'completed');
  assert.deepEqual(run.lead.notifications, ['Выполнено']);
});

test('enum eq/neq/in/notin для одного значения и множественного списка, плюс заполнено и пусто', () => {
  const single = lead({ status: 'А' });
  assert.equal(evaluate(rule('status', 'eq', 'А'), single), true);
  assert.equal(evaluate(rule('status', 'eq', 'Б'), single), false);
  assert.equal(evaluate(rule('status', 'neq', 'Б'), single), true);
  assert.equal(evaluate(rule('status', 'neq', 'А'), single), false);
  assert.equal(evaluate(rule('status', 'in', 'Б,А'), single), true);
  assert.equal(evaluate(rule('status', 'in', 'Б,В'), single), false);
  assert.equal(evaluate(rule('status', 'notin', 'Б,В'), single), true);
  assert.equal(evaluate(rule('status', 'notin', 'А,В'), single), false);
  const multi = lead({ status: ['А', 'Б'] });
  assert.equal(evaluate(rule('status', 'eq', 'А'), multi), true);
  assert.equal(evaluate(rule('status', 'eq', 'В'), multi), false);
  assert.equal(evaluate(rule('status', 'neq', 'В'), multi), true);
  assert.equal(evaluate(rule('status', 'neq', 'А'), multi), false);
  assert.equal(evaluate(rule('status', 'in', 'В,Б'), multi), true);
  assert.equal(evaluate(rule('status', 'in', 'В,Г'), multi), false);
  assert.equal(evaluate(rule('status', 'notin', 'В,Г'), multi), true);
  assert.equal(evaluate(rule('status', 'notin', 'А,В'), multi), false);
  assert.equal(evaluate(rule('phone', 'filled'), lead({ phone: '' })), false);
  assert.equal(evaluate(rule('phone', 'empty'), lead({ phone: '' })), true);
  assert.equal(evaluate(rule('phone', 'filled'), lead({ phone: '123' })), true);
  assert.equal(evaluate(rule('phone', 'empty'), lead({ phone: '123' })), false);
  assert.equal(evaluate(rule('status', 'filled'), lead({ status: [] })), false);
  assert.equal(evaluate(rule('status', 'empty'), lead({ status: [] })), true);
  assert.equal(evaluate(rule('status', 'filled'), multi), true);
  assert.equal(evaluate(rule('status', 'empty'), multi), false);
  const matched = simulate(graph({ condition: rule('status', 'in', 'В,Б') }), multi);
  assert.equal(matched.status, 'completed');
  assert.deepEqual(matched.lead.notifications, ['Выполнено']);
  const missed = simulate(graph({ condition: rule('status', 'eq', 'В') }), multi);
  assert.equal(missed.status, 'waiting');
});

test('группа только с условием ведёт на ноду только с действием', () => {
  const process = graph({ condition: rule('status', 'eq', 'Готов'), actionNode: true });
  assert.equal(process.nodes[0].config.groups![0].actions.length, 0);
  assert.equal(process.nodes[1].config.activation, undefined);
  assert.deepEqual(validateAutomation(process, ['new', 'done']), []);
  let run = simulate(process);
  assert.equal(run.status, 'waiting');
  assert.equal(run.traversedEdges.includes('to-action'), false);
  run = drain(updateSimulationField(run, 'status', 'Готов'));
  assert.equal(run.status, 'completed');
  assert.ok(run.traversedEdges.includes('to-action'));
  assert.deepEqual(run.lead.notifications, ['Выполнено']);
});

test('политика Иначе не ждёт; старый триггер по-прежнему отклоняет чужое событие', () => {
  const otherwise = simulate(graph({ condition: rule('status', 'eq', 'Готов'), onNoMatch: 'else', fallback: true }));
  assert.equal(otherwise.status, 'completed');
  assert.ok(otherwise.traversedEdges.includes('else'));
  assert.equal(otherwise.lead.notifications.length, 0);
  const legacy = simulate(graph({ activation: { event: 'field-changed', field: 'status', fieldMode: 'changed' } }));
  assert.equal(legacy.status, 'stopped');
  assert.equal(legacy.lead.notifications.length, 0);
});

test('запуск условия подписан только на создание лида и на поля самого условия', () => {
  const groups = graph({ condition: rule('status', 'eq', 'Готов') }).nodes[0].config.groups!;
  const nested = structuredClone(groups);
  nested[0].condition = { id: 'outer', type: 'group', mode: 'and', children: [rule('phone', 'filled'), { id: 'inner', type: 'group', mode: 'or', children: [{ id: 'stage', type: 'rule', field: 'stage', operator: 'eq', value: 'done' }] }] };
  assert.equal(conditionEntryMatches(groups, event), true);
  assert.equal(conditionEntryMatches(groups, { kind: 'field-changed', field: 'status', at }), true);
  assert.equal(conditionEntryMatches(groups, { kind: 'field-changed', field: 'phone', at }), false);
  assert.equal(conditionEntryMatches(groups, { kind: 'field-filled', field: 'status', at }), false);
  assert.equal(conditionEntryMatches(groups, { kind: 'stage-changed', field: 'stage', fromStageId: 'new', toStageId: 'done', at }), false);
  assert.equal(conditionEntryMatches(groups, { kind: 'time', field: '', at }), false);
  assert.equal(conditionEntryMatches(nested, { kind: 'field-changed', field: 'phone', at }), true);
  assert.equal(conditionEntryMatches(nested, { kind: 'stage-changed', field: 'stage', at }), true);
  assert.equal(conditionEntryMatches(nested, { kind: 'field-filled', field: 'phone', at }), false);
  assert.equal(conditionEntryMatches([], event), false);
});

const draft = { name: 'Тест условия', phone: '+79991234567', telegram: '', email: '', city: '', source: '' };
function publish(process: Automation) {
  const state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  funnel.automations = [];
  publishAutomation(state, funnel.id, process, null);
  return state;
}
function runs(state: ReturnType<typeof publish>) { return Object.values(state.runs ?? {}); }

test('живой запуск: одно совпадение на создание и изменение поля, без второго запуска и без чужого поля', () => {
  const state = publish(graph({ condition: rule(SUITABLE_FIELD, 'eq', 'false') }));
  const before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, draft, true);
  setField(state, leadId, SUITABLE_FIELD, false);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'completed');
  assert.equal(Object.values(state.notifications ?? {}).length, 1);
  const id = runs(state)[0].id;
  let next = structuredClone(state);
  setField(state, leadId, RESULT_FIELD, 'Другое');
  reconcileAutomations(next, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].id, id);
  assert.equal(Object.values(state.notifications ?? {}).length, 1);
});

test('живой запуск ждёт поле и этап и не открывает второй процесс', () => {
  const state = publish(graph({ condition: rule(SUITABLE_FIELD, 'eq', 'false') }));
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, draft, true);
  reconcileAutomations(before, state);
  const id = runs(state)[0].id;
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, true);
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].id, id);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  assert.equal(Object.values(state.notifications ?? {}).length, 0);
  before = structuredClone(state);
  setField(state, leadId, RESULT_FIELD, 'Не то поле');
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, false);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].id, id);
  assert.equal(runs(state)[0].simulation.status, 'completed');
  assert.equal(Object.values(state.notifications ?? {}).length, 1);
});

test('живая смена этапа будит условие этапа; изменение поля процесс не начинает заново', () => {
  const target = `${REVIEW_FUNNEL}:1`;
  const state = publish(graph({ condition: rule('stage', 'eq', target) }));
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, draft, true);
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, true);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  const moved = applyLeadAction(state, { kind: 'stage', ids: [leadId], value: 'Качественные', comment: '' });
  assert.deepEqual(moved.failures, []);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'completed');
  assert.equal(Object.values(state.notifications ?? {}).length, 1);
});

test('живой список: одно значение и множественный список проходят через то же условие', () => {
  const state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  funnel.automations = [];
  const single = createCustomField(state, REVIEW_FUNNEL, { id: 'custom:simple:single', label: 'Один список', type: 'enum', scope: 'lead', section: 'Проверка', choices: [{ id: 'a', label: 'А' }, { id: 'b', label: 'Б' }, { id: 'c', label: 'В' }] });
  const multi = createCustomField(state, REVIEW_FUNNEL, { id: 'custom:simple:multi', label: 'Мультисписок', type: 'enum', scope: 'lead', section: 'Проверка', multiple: true, choices: [{ id: 'a', label: 'А' }, { id: 'b', label: 'Б' }, { id: 'c', label: 'В' }, { id: 'd', label: 'Г' }] });
  publishAutomation(state, funnel.id, graph({ condition: rule(single.id, 'eq', 'a') }), null);
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, draft, true);
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, single.id, 'b');
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, single.id, 'a');
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].simulation.status, 'completed');
  assert.equal(Object.values(state.notifications ?? {}).length, 1);

  funnel.automations = [];
  state.runs = {}; state.notifications = {};
  publishAutomation(state, funnel.id, graph({ condition: rule(multi.id, 'in', 'c,b') }), null);
  before = structuredClone(state);
  setField(state, leadId, multi.id, ['a']);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, multi.id, ['a', 'd']);
  reconcileAutomations(before, state);
  assert.equal(runs(state)[0].simulation.status, 'waiting');
  before = structuredClone(state);
  setField(state, leadId, multi.id, ['a', 'b']);
  reconcileAutomations(before, state);
  assert.equal(runs(state).length, 1);
  assert.equal(runs(state)[0].simulation.status, 'completed');
  assert.equal(Object.values(state.notifications ?? {}).length, 1);
});
