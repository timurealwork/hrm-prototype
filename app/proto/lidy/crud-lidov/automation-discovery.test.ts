import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateLegacy, STORAGE_KEY } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { setField, updateDefinition } from '../../../../lib/hrm/commands.ts';
import { createCustomField } from '../../../../lib/hrm/custom-fields.ts';
import { applyLeadAction } from '../../../../components/design-lab/lead-model.ts';
import { completeTask, domainChanges, packRun, reconcileAutomations, unpackRun } from '../../../../lib/automation/live.ts';
import { REVIEW_FUNNEL, SUITABLE_FIELD } from '../../../../lib/automation/candidate-review.ts';
import { createNode, type Automation, type BlockConfig, type ProcessField } from '../../../../lib/automation/model.ts';
import { joinProgress, startSimulation, stepSimulation, stopSimulation, updateSimulationField } from '../../../../lib/automation/runtime.ts';
import { publishAutomation, saveAutomation } from '../../../../lib/automation/storage.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import type { HrmState } from '../../../../lib/hrm/model.ts';

function transaction(state: HrmState, recipe: (next: HrmState) => void) {
  const before = structuredClone(state); recipe(state); reconcileAutomations(before, state);
}
function review(config: Partial<BlockConfig> = {}) {
  const state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  const process = funnel.automations![0];
  Object.assign(process.nodes.find(node => node.kind === 'wait-field')!.config, config);
  process.published = undefined; process.published = structuredClone(process);
  let leadId = 0;
  transaction(state, next => { leadId = createCandidateLead(next, REVIEW_FUNNEL, { name: 'Discovery тест', phone: '+79990000001', telegram: '', email: '', city: '', source: '' }, true).leadId; });
  return { state, leadId, process };
}
function completeChecks(state: HrmState, leadId: number) {
  for (const task of Object.values(state.tasks!).filter(task => task.leadId === leadId)) transaction(state, next => completeTask(next, task.id));
}
function reviewRun(state: HrmState, leadId: number) {
  return Object.values(state.runs!).find(run => run.leadId === leadId && run.automationId === 'candidate-review-process')!;
}
function restore(state: HrmState): HrmState {
  const restored = migrateLegacy(key => key === STORAGE_KEY ? JSON.stringify(state) : null);
  reconcileAutomations(restored, restored, false); return restored;
}

for (const decision of [true, false]) test(`позднее решение ${decision}: то же исполнение, перезагрузка, повторная запись и пересмотр без дублей`, () => {
  const { state, leadId } = review(); const runId = reviewRun(state, leadId).id;
  const tasks = Object.values(state.tasks!);
  transaction(state, next => completeTask(next, tasks[0].id));
  const progress = joinProgress(unpackRun(reviewRun(state, leadId)), state.funnels.find(f => f.id === REVIEW_FUNNEL)!.automations![0].nodes.find(node => node.kind === 'parallel-join')!.id);
  assert.match(progress, /1 из 2/);
  assert.equal(reviewRun(state, leadId).simulation.pending.some(item => item.kind === 'field'), false);
  transaction(state, next => completeTask(next, tasks[1].id));
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:0`);
  const restored = restore(state);
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, null));
  assert.equal(reviewRun(restored, leadId).simulation.status, 'waiting');
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, decision));
  assert.equal(reviewRun(restored, leadId).id, runId);
  assert.equal(reviewRun(restored, leadId).simulation.status, 'completed');
  assert.equal(restored.leads[leadId].stageId, `${REVIEW_FUNNEL}:${decision ? 1 : 2}`);
  assert.equal(Object.values(restored.tasks!).length, 2);
  const count = Object.values(restored.notifications!).length;
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, decision));
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, !decision));
  assert.equal(Object.values(restored.notifications!).length, count);
  assert.equal(reviewRun(restored, leadId).simulation.log.filter(entry => entry.message.startsWith('Ожидание завершено')).length, 1);
});

for (const decision of [true, false]) test(`раннее значение ${decision} принимается после обеих проверок`, () => {
  const { state, leadId } = review();
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, decision));
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:0`);
  completeChecks(state, leadId);
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:${decision ? 1 : 2}`);
  assert.equal(reviewRun(state, leadId).simulation.status, 'completed');
});

test('Изменено: сохраняется исходное значение, повторная запись не пробуждает, очистка пробуждает', () => {
  const { state, leadId } = review({ fieldWaitMode: 'changed' });
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, true));
  completeChecks(state, leadId);
  const restored = restore(state);
  assert.equal(reviewRun(restored, leadId).simulation.pending[0].initialFieldValue, true);
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, true));
  assert.equal(reviewRun(restored, leadId).simulation.status, 'waiting');
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, null));
  assert.equal(reviewRun(restored, leadId).simulation.status, 'completed');
  assert.match(reviewRun(restored, leadId).simulation.log.find(entry => entry.message.startsWith('Ожидание завершено'))!.message, /Не заполнено/);
});

test('Равно: false является целевым значением; несовпадение ждёт после перезагрузки', () => {
  const { state, leadId } = review({ fieldWaitMode: 'equals', typedValue: false });
  completeChecks(state, leadId);
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, true));
  assert.equal(reviewRun(state, leadId).simulation.status, 'waiting');
  const restored = restore(state);
  transaction(restored, next => setField(next, leadId, SUITABLE_FIELD, false));
  assert.equal(reviewRun(restored, leadId).simulation.status, 'completed');
  assert.equal(restored.leads[leadId].stageId, `${REVIEW_FUNNEL}:2`);
});

test('ожидание изолировано от другого поля и другого лида; архив и остановка не возобновляются', () => {
  const { state, leadId } = review(); completeChecks(state, leadId);
  let second = 0;
  transaction(state, next => { second = createCandidateLead(next, REVIEW_FUNNEL, { name: 'Другой', phone: '+79990000002', telegram: '', email: '', city: '', source: '' }, true).leadId; });
  transaction(state, next => setField(next, second, SUITABLE_FIELD, true));
  const other = createCustomField(state, REVIEW_FUNNEL, { label: 'Другое поле', type: 'boolean', scope: 'lead', section: 'Поля' });
  transaction(state, next => setField(next, leadId, other.id, true));
  assert.equal(reviewRun(state, leadId).simulation.status, 'waiting');
  const stopped = structuredClone(state);
  stopped.runs![reviewRun(stopped, leadId).id].simulation = packRun(stopSimulation(unpackRun(reviewRun(stopped, leadId))));
  transaction(stopped, next => setField(next, leadId, SUITABLE_FIELD, true));
  assert.equal(reviewRun(stopped, leadId).simulation.status, 'stopped');
  transaction(state, next => { next.leads[leadId].active = false; });
  assert.equal(reviewRun(state, leadId).simulation.status, 'stopped');
  transaction(state, next => { next.leads[leadId].values[SUITABLE_FIELD] = { value: true }; });
  assert.equal(reviewRun(state, leadId).simulation.status, 'stopped');
});

function simpleWait(config: BlockConfig) {
  const start = createNode('lead-created', { x: 0, y: 0 });
  const wait = createNode('wait-field', { x: 0, y: 200 }); wait.config = { field: 'value', ...config };
  const end = createNode('end', { x: 0, y: 400 });
  const process: Automation = { id: 'wait-test', name: 'Ожидание', version: 1, nodes: [start, wait, end], edges: [{ id: 'a', source: start.id, target: wait.id, branch: 'next', title: '' }, { id: 'b', source: wait.id, target: end.id, branch: 'next', title: '' }], viewport: { x: 0, y: 0, zoom: 1 } };
  return process;
}
function drain(run: ReturnType<typeof startSimulation>) {
  for (let i = 0; run.status === 'running' && i < 30; i++) run = stepSimulation(run);
  return run;
}
const simulated = (config: BlockConfig, value: unknown, field: ProcessField) => drain(startSimulation(simpleWait(config), { id: '1', name: '', stageId: 'initial', fields: { value }, tasks: [], notifications: [] }, { kind: 'lead-created', field: '', at: '2026-11-11T12:00:00Z' }, ['initial'], { fields: [field] }));

for (const value of [false, 0]) test(`симулятор: заполненность и равенство сохраняют тип ${value}`, () => {
  const field: ProcessField = { value: 'value', label: 'Поле', type: typeof value === 'boolean' ? 'boolean' : 'number' };
  assert.equal(simulated({}, value, field).status, 'completed');
  assert.equal(simulated({ fieldWaitMode: 'equals', typedValue: value }, value, field).status, 'completed');
  let run = simulated({ fieldWaitMode: 'equals', typedValue: value }, null, field);
  assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'value', value));
  assert.equal(run.status, 'completed');
});

test('симулятор: Изменено не пропускает заполненное поле и сохраняет baseline после JSON', () => {
  let run = simulated({ fieldWaitMode: 'changed' }, 0, { value: 'value', label: 'Число', type: 'number' });
  const snapshot = JSON.parse(JSON.stringify(packRun(run)));
  run = { ...snapshot, fired: new Set(snapshot.fired) };
  assert.equal(updateSimulationField(run, 'value', 0).status, 'waiting');
  assert.equal(drain(updateSimulationField(run, 'value', null)).status, 'completed');
});

test('Равно: список сравнивается по ID, деньги — по сумме и валюте', () => {
  const list: ProcessField = { value: 'value', label: 'Список', type: 'enum', definition: { id: 'value', key: 'value', label: 'Список', type: 'enum', multiple: true, choices: [{ id: 'a', label: 'Первый' }, { id: 'b', label: 'Второй' }], source: 'custom', scope: 'lead', section: '' } };
  assert.equal(simulated({ fieldWaitMode: 'equals', typedValue: ['a', 'b'] }, ['b', 'a'], list).status, 'completed');
  const changed = simulated({ fieldWaitMode: 'changed' }, ['a', 'b'], list);
  assert.equal(updateSimulationField(changed, 'value', ['b', 'a']).status, 'waiting');
  const ordered = simulated({ fieldWaitMode: 'changed' }, ['a', 'b'], { value: 'value', label: 'Повторяемая группа', type: 'repeat' });
  assert.equal(drain(updateSimulationField(ordered, 'value', ['b', 'a'])).status, 'completed');
  const money: ProcessField = { ...list, type: 'money', definition: { ...list.definition!, type: 'money', multiple: false } };
  let run = simulated({ fieldWaitMode: 'equals', typedValue: { amount: 0, currency: 'RUB' } }, { currency: 'USD', amount: 0 }, money);
  assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'value', { currency: 'RUB', amount: 0 }));
  assert.equal(run.status, 'completed');
});

test('валидация ожидания: неверный тип, пустая цель, удалённое поле и этап блокируют запуск', () => {
  const fields: ProcessField[] = [{ value: 'value', label: 'Поле', type: 'boolean' }];
  for (const config of [{ fieldWaitMode: 'equals', typedValue: null }, { fieldWaitMode: 'equals', typedValue: 'false' }, { field: 'missing' }, { field: 'stage' }]) assert.ok(validateAutomation(simpleWait(config as BlockConfig), ['initial'], fields).length > 0);
  assert.deepEqual(validateAutomation(simpleWait({ fieldWaitMode: 'equals', typedValue: false }), ['initial'], fields), []);
});

test('переименование поля сохраняет ожидание; удаление даёт ошибку и блокирует публикацию', () => {
  const { state, leadId, process } = review(); completeChecks(state, leadId);
  transaction(state, next => updateDefinition(next, SUITABLE_FIELD, { label: 'Решение HR' }));
  assert.equal(reviewRun(state, leadId).simulation.status, 'waiting');
  transaction(state, next => updateDefinition(next, SUITABLE_FIELD, { retired: true }));
  assert.equal(reviewRun(state, leadId).simulation.status, 'error');
  assert.match(reviewRun(state, leadId).simulation.log.at(-1)!.message, /поле.*удалено/i);
  assert.throws(() => publishAutomation(state, REVIEW_FUNNEL, process, JSON.stringify(process)), /поле/i);
});

test('этап: создание и сохранение прежнего этапа не запускают правило; ручной переход сохраняет источник', () => {
  const { state, leadId } = review();
  assert.equal(Object.values(state.runs!).length, 1);
  assert.deepEqual(domainChanges(state, structuredClone(state)), []);
  transaction(state, next => {
    const result = applyLeadAction(next, { kind: 'stage', ids: [leadId], value: `${REVIEW_FUNNEL}:1`, comment: '' }); assert.deepEqual(result.failures, []);
  });
  const run = Object.values(state.runs!).find(run => run.automationId === 'candidate-review-approved')!;
  assert.equal(run.simulation.event.source, 'manual');
  assert.equal(run.simulation.event.fromStageId, `${REVIEW_FUNNEL}:0`);
  assert.equal(run.simulation.event.toStageId, `${REVIEW_FUNNEL}:1`);
  assert.match(run.simulation.log.map(entry => entry.message).join('\n'), /ручное изменение/);
});

test('автоматическая смена этапа хранит причинный запуск и ноду', () => {
  const { state, leadId } = review(); completeChecks(state, leadId);
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, true));
  const run = Object.values(state.runs!).find(run => run.automationId === 'candidate-review-approved')!;
  assert.equal(run.simulation.event.source, 'automation');
  assert.equal(run.simulation.event.sourceRunId, reviewRun(state, leadId).id);
  assert.ok(run.simulation.event.sourceNodeId);
});

test('взаимный цикл смены этапов останавливается с диагностикой и не откатывает лид', () => {
  const { state, leadId } = review();
  const funnel = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!;
  funnel.graph!.edges.push({ id: 'cycle-return', source: `${REVIEW_FUNNEL}:1`, target: `${REVIEW_FUNNEL}:0`, title: '' });
  for (const [index, target] of [[0, 1], [1, 0]]) {
    const trigger = createNode('stage-changed', { x: 0, y: 0 }); trigger.config.stageId = `${REVIEW_FUNNEL}:${index}`;
    const action = createNode('stage-transition', { x: 0, y: 200 }); action.config.stageId = `${REVIEW_FUNNEL}:${target}`;
    const end = createNode('end', { x: 0, y: 400 });
    const process: Automation = { id: `cycle-${index}`, name: `Цикл ${index}`, version: 1, nodes: [trigger, action, end], edges: [{ id: `a-${index}`, source: trigger.id, target: action.id, branch: 'next', title: '' }, { id: `b-${index}`, source: action.id, target: end.id, branch: 'next', title: '' }], viewport: { x: 0, y: 0, zoom: 1 } };
    publishAutomation(state, funnel.id, process, null);
  }
  transaction(state, next => { next.leads[leadId].stageId = `${REVIEW_FUNNEL}:1`; });
  assert.ok(state.leads[leadId].active);
  assert.ok(Object.values(state.runs!).length < 10);
  const errors = Object.values(state.runs!).filter(run => run.simulation.status === 'error');
  assert.ok(errors.some(run => run.simulation.log.some(entry => entry.message.includes('цикл автоматизаций'))));
});

test('И ждёт запущенные ветви, а не все альтернативные выходы IF', () => {
  const process = simpleWait({});
  const start = process.nodes[0], end = process.nodes[2];
  const split = createNode('parallel-split', { x: 0, y: 100 });
  const condition = createNode('condition', { x: 0, y: 200 });
  condition.config.condition = { id: 'g', type: 'group', mode: 'and', children: [{ id: 'r', type: 'rule', field: 'value', operator: 'filled', value: '' }] };
  const join = createNode('parallel-join', { x: 0, y: 400 });
  const yes = createNode('action', { x: 0, y: 300 }); yes.config = { action: 'notify', message: 'Да' };
  const no = createNode('action', { x: 300, y: 300 }); no.config = { action: 'notify', message: 'Нет' };
  split.config.joinId = join.id;
  process.nodes = [start, split, condition, yes, no, join, end];
  process.edges = [[start, split, 'next'], [split, condition, 'next'], [split, join, 'next'], [condition, yes, 'true'], [condition, no, 'false'], [yes, join, 'next'], [no, join, 'next'], [join, end, 'next']].map(([source, target, branch], index) => ({ id: String(index), source: (source as typeof start).id, target: (target as typeof start).id, branch: branch as string, title: '' }));
  for (const value of [null, true]) {
    const run = drain(startSimulation(process, { id: '1', name: '', stageId: 'initial', fields: { value }, tasks: [], notifications: [] }, { kind: 'lead-created', field: '', at: '2026-11-11T12:00:00Z' }, ['initial'], { fields: [{ value: 'value', label: 'Решение', type: 'boolean' }] }));
    assert.equal(run.status, 'completed');
    assert.deepEqual(run.lead.notifications, [value ? 'Да' : 'Нет']);
    assert.equal(run.log.filter(entry => entry.message.includes('Все ожидаемые ветки поступили')).length, 1);
  }
});

test('отключённое ожидание задачи пропускает ветку после создания задачи', () => {
  const state = migrateLegacy(() => null);
  const process = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!.automations![0];
  for (const node of process.nodes.filter(node => node.kind === 'task')) node.config.waitForTask = false;
  process.published = undefined; process.published = structuredClone(process);
  let leadId = 0;
  transaction(state, next => { leadId = createCandidateLead(next, REVIEW_FUNNEL, { name: 'Без ожидания', phone: '+79990000003', telegram: '', email: '', city: '', source: '' }, true).leadId; });
  assert.equal(Object.values(state.tasks!).filter(task => task.status === 'open').length, 2);
  assert.equal(reviewRun(state, leadId).simulation.pending[0].kind, 'field');
});

test('черновик с новым режимом не меняет семантику уже запущенного ожидания', () => {
  const { state, leadId, process } = review(); completeChecks(state, leadId);
  const wait = process.nodes.find(node => node.kind === 'wait-field')!;
  wait.config.fieldWaitMode = 'equals'; wait.config.typedValue = false;
  assert.equal(reviewRun(state, leadId).simulation.process.nodes.find(node => node.id === wait.id)!.config.fieldWaitMode, undefined);
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, true));
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:1`);
});

test('удалённый этап блокирует триггер перехода и условие по этапу', () => {
  const { state } = review();
  const funnel = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!;
  const stages = funnel.stages.filter(stage => stage.id !== `${REVIEW_FUNNEL}:1`).map(stage => stage.id);
  const rule = funnel.automations![1];
  assert.ok(validateAutomation(rule, stages, [{ value: 'stage', label: 'Этап', type: 'stage' }]).some(issue => issue.message.includes('целевой этап отсутствует')));
  const process = simpleWait({});
  const condition = process.nodes[1]; condition.kind = 'condition'; condition.config = { condition: { id: 'g', type: 'group', mode: 'and', children: [{ id: 'r', type: 'rule', field: 'stage', operator: 'eq', value: `${REVIEW_FUNNEL}:1` }] } };
  const edge = process.edges[1]; edge.branch = 'true'; process.edges.push({ ...edge, id: 'false', branch: 'false' });
  assert.ok(validateAutomation(process, stages, [{ value: 'stage', label: 'Этап', type: 'stage' }]).some(issue => issue.message.includes('Этап в условии удалён')));
});

test('ИЛИ: поздняя задача после решения не повторяет завершённую ветку и не показывает новый барьер', () => {
  const state = migrateLegacy(() => null);
  const process = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!.automations![0];
  const join = process.nodes.find(node => node.kind === 'parallel-join')!; join.config.joinMode = 'or';
  process.published = undefined; process.published = structuredClone(process);
  let leadId = 0;
  transaction(state, next => { leadId = createCandidateLead(next, REVIEW_FUNNEL, { name: 'Поздняя ветка', phone: '+79990000004', telegram: '', email: '', city: '', source: '' }, true).leadId; });
  const tasks = Object.values(state.tasks!);
  transaction(state, next => completeTask(next, tasks[0].id));
  transaction(state, next => setField(next, leadId, SUITABLE_FIELD, true));
  assert.equal(state.tasks![tasks[1].id].status, 'open');
  assert.equal(joinProgress(unpackRun(reviewRun(state, leadId)), join.id), '');
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:1`);
  const count = Object.values(state.notifications!).length;
  transaction(state, next => completeTask(next, tasks[1].id));
  assert.equal(reviewRun(state, leadId).simulation.status, 'completed');
  assert.equal(Object.values(state.notifications!).length, count);
});

test('сохранение и переименование автоматизации не переставляет основной процесс воронки', () => {
  const { state } = review();
  const funnel = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!;
  const ids = funnel.automations!.map(process => process.id);
  const process = structuredClone(funnel.automations![0]); const expected = JSON.stringify(process);
  process.name = 'Переименованный процесс';
  saveAutomation(state, funnel.id, process, expected);
  assert.deepEqual(funnel.automations!.map(process => process.id), ids);
  assert.notEqual(funnel.automations![0].published!.name, process.name);
});
