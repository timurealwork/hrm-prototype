import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, entryNodes, newLeadGroup, ports, type Automation, type ConditionGroup, type NodeActivation, type ProcessField, type TestLead } from '../../../../lib/automation/model.ts';
import { createPreset, eventMatchesActivation, presetKinds } from '../../../../lib/automation/standard-node.ts';
import { activationComparisonField, activationOperatorOptions } from '../../../../lib/automation/field-activation.ts';
import { editorDraft } from '../../../../lib/automation/editor-draft.ts';
import { evaluate, startSimulation, stepSimulation, updateSimulationField, updateSimulationStage, resumePending, type Simulation } from '../../../../lib/automation/runtime.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import { cloneAutomation } from '../../../../lib/automation/clone.ts';

const event = { kind: 'lead-created' as const, field: '', at: '2026-11-13T09:00:00Z' };
const lead: TestLead = { id: 'test', name: 'Тест', fields: { status: 'Новый', phone: '', owner: 'HR' }, stageId: 'new', tasks: [], notifications: [] };
const check = (field: string, operator: string, value = ''): ConditionGroup => ({ id: 'condition', type: 'group', mode: 'and', children: [{ id: 'rule', type: 'rule', field, operator: operator as 'eq', value }] });
function drain(run: Simulation) { for (let i = 0; i < 50 && run.status === 'running'; i++) run = stepSimulation(run); return run; }
function setup() {
  const process = editorDraft(createAutomation());
  const [, step, end] = process.nodes;
  step.config.standard = true;
  step.config.fallbackEnabled = false;
  step.config.groups![0].actions = [{ id: 'notice', action: 'notify', subject: 'Готово', message: 'Выполнено', recipient: 'HR' }];
  process.edges = [{ id: 'entry', source: process.nodes[0].id, target: step.id, branch: 'next', title: '' }, ...ports(step).map(port => ({ id: `out-${port.id}`, source: step.id, target: end.id, branch: port.id, title: '' }))];
  return process;
}
const start = (process: Automation, value = lead) => drain(startSimulation(process, value, event, ['new', 'done']));
const roundTrip = (run: Simulation): Simulation => ({ ...JSON.parse(JSON.stringify(run)), fired: new Set(run.fired) });

test('все пресеты используют одну ноду, сохраняют конфигурацию и не меняют исходный граф', () => {
  const process = setup(); const before = JSON.stringify(process);
  for (const kind of presetKinds) {
    const node = createPreset(kind, { x: 10, y: 20 }, process);
    assert.equal(node.kind, 'lead');
    assert.equal(node.config.standard, true);
    if (['lead-created', 'field-changed', 'stage-changed'].includes(kind)) assert.equal(node.config.activation?.event, kind);
    else if (kind !== 'lead') assert.equal(node.config.groups![0].actions[0].action, kind);
  }
  assert.equal(JSON.stringify(process), before);
});

test('пустое поле ждёт, false и 0 продолжают сразу, режим заполненности не использует truthiness', () => {
  for (const value of [null, '', false, 0]) {
    const process = setup(); process.nodes[1].config.activation = { event: 'field-changed', field: 'status', fieldMode: 'filled' };
    let run = start(process, { ...lead, fields: { ...lead.fields, status: value } });
    if (value === null || value === '') {
      assert.equal(run.status, 'waiting');
      run = drain(updateSimulationField(roundTrip(run), 'status', false));
    }
    assert.equal(run.status, 'completed'); assert.equal(run.lead.notifications.length, 1);
  }
});

test('следующее изменение: старое значение не подходит, повторная запись не будит, очистка будит после JSON', () => {
  const process = setup(); process.nodes[1].config.activation = { event: 'field-changed', field: 'status', fieldMode: 'changed' };
  let run = start(process); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(roundTrip(run), 'status', 'Новый')); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'phone', '123')); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'status', '')); assert.equal(run.status, 'completed');
  assert.equal(run.lead.notifications.length, 1);
});

test('триггер в начале принимает фактическое событие без второго изменения', () => {
  const process = setup(); const root = process.nodes[0]; root.config.activation = { event: 'field-changed', field: 'status', fieldMode: 'changed' };
  const run = drain(startSimulation(process, lead, { ...event, kind: 'field-changed', field: 'status', oldValue: 'До', newValue: 'Новый' }, ['new', 'done']));
  assert.equal(run.status, 'completed');
  assert.equal(start(process).status, 'stopped');
});

test('новый триггер выбирает операторы по типу поля, включая пользовательские поля', () => {
  const cases = [
    ['text', ['contains', 'notcontains', 'equal', 'not', 'filled', 'empty']],
    ['phone', ['equal', 'not', 'filled', 'empty']],
    ['number', ['equal', 'not', 'greater', 'less', 'between', 'filled', 'empty']],
    ['date', ['equal', 'not', 'greater', 'less', 'between', 'filled', 'empty']],
    ['datetime', ['equal', 'not', 'greater', 'less', 'between', 'filled', 'empty']],
    ['time', ['equal', 'not', 'greater', 'less', 'between', 'filled', 'empty']],
    ['money', ['equal', 'not', 'greater', 'less', 'between', 'filled', 'empty']],
    ['enum', ['equal', 'not', 'in', 'notin', 'filled', 'empty']],
    ['boolean', ['equal', 'not', 'filled', 'empty']],
    ['employee', ['equal', 'not', 'in', 'notin', 'filled', 'empty']],
    ['entity', ['equal', 'not', 'in', 'notin', 'filled', 'empty']],
    ['file', ['filled', 'empty']],
    ['repeat', ['filled', 'empty']],
  ] as const;
  for (const [type, operators] of cases) {
    const field: ProcessField = { value: 'custom', label: 'Пользовательское поле', type };
    assert.deepEqual(activationOperatorOptions(activationComparisonField(field)).map(option => option.value), ['changed', ...operators], type);
  }
  const multi: ProcessField = { value: 'custom', label: 'Список', type: 'enum', definition: {
    id: 'custom', key: 'custom', label: 'Список', type: 'enum', source: 'custom', scope: 'lead', section: '', multiple: true,
    choices: [{ id: 'a', label: 'Первый' }, { id: 'b', label: 'Второй' }],
  } };
  assert.deepEqual(activationOperatorOptions(activationComparisonField(multi)).map(option => option.value), ['changed', 'in', 'notin', 'filled', 'empty']);
  const activation: NodeActivation = { event: 'field-changed', field: multi.value, fieldCondition: { op: 'in', values: ['a'] } };
  const change = { ...event, kind: 'field-changed' as const, field: multi.value, newValue: ['a', 'b'] };
  assert.equal(eventMatchesActivation(activation, { ...change, oldValue: ['b'] }, [multi]), true);
  assert.equal(eventMatchesActivation(activation, { ...change, oldValue: ['b', 'a'] }, [multi]), false);
});

test('связанный триггер ждёт подходящее новое значение даже при исходном совпадении', () => {
  const process = setup();
  process.nodes[1].config.activation = { event: 'field-changed', field: 'status', fieldCondition: { op: 'contains', value: 'нов' } };
  let run = start(process);
  assert.equal(run.status, 'waiting');
  for (const [field, value] of [['status', 'Новый'], ['phone', '123'], ['status', 'Отказ']] as const) {
    run = drain(updateSimulationField(roundTrip(run), field, value));
    assert.equal(run.status, 'waiting');
  }
  run = drain(updateSimulationField(roundTrip(run), 'status', 'Новый'));
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.notifications.length, 1);
});

test('новый старт проверяет фактическое значение, границы и очистку', () => {
  const process = setup();
  const activation = process.nodes[0].config.activation = { event: 'field-changed', field: 'age', fieldCondition: { op: 'between', from: '0', to: '10' } };
  const simulateChange = (oldValue: unknown, newValue: unknown) => drain(startSimulation(
    process, { ...lead, fields: { ...lead.fields, age: newValue } },
    { ...event, kind: 'field-changed', field: 'age', oldValue, newValue }, ['new', 'done'],
  ));
  assert.equal(simulateChange(0, 0).status, 'stopped');
  assert.equal(simulateChange(5, 11).status, 'stopped');
  assert.equal(simulateChange(5, 0).status, 'completed');
  assert.equal(simulateChange(11, 10).status, 'completed');
  process.nodes[0].config.activation = { ...activation, fieldCondition: { op: 'empty' } };
  assert.equal(simulateChange(0, null).status, 'completed');
  assert.equal(simulateChange(null, null).status, 'stopped');
  for (const fieldCondition of [{ op: '' }, { op: 'contains', value: '3' }, { op: 'equal' }, { op: 'between', from: '10', to: '0' }] as const) {
    process.nodes[0].config.activation = { ...activation, fieldCondition };
    assert.ok(validateAutomation(process, ['new', 'done']).some(issue => issue.nodeId === process.nodes[0].id));
  }
});

test('условия не выполнены: выход Иначе или ожидание; принятый триггер не запрашивается повторно', () => {
  for (const policy of ['else', 'wait'] as const) {
    const process = setup(); const step = process.nodes[1];
    step.config.activation = { event: 'field-changed', field: 'phone', fieldMode: 'filled' };
    step.config.groups![0].condition = check('status', 'eq', 'Готов');
    step.config.onNoMatch = policy; step.config.fallbackEnabled = policy === 'else';
    if (policy === 'else') process.edges.push({ id: 'else', source: step.id, target: process.nodes[2].id, branch: 'default', title: '' });
    let run = start(process, { ...lead, fields: { ...lead.fields, phone: '123' } });
    if (policy === 'else') { assert.equal(run.status, 'completed'); assert.ok(run.traversedEdges.includes('else')); assert.equal(run.lead.notifications.length, 0); }
    else {
      assert.equal(run.status, 'waiting');
      run = updateSimulationField(roundTrip(run), 'phone', '');
      run = drain(updateSimulationField(run, 'status', 'Готов'));
      assert.equal(run.status, 'completed'); assert.equal(run.lead.notifications.length, 1);
    }
  }
});

test('после ожидающего триггера ложное условие сразу идёт по Иначе', () => {
  const process = setup(); const step = process.nodes[1];
  step.config.activation = { event: 'field-changed', field: 'phone', fieldMode: 'changed' };
  step.config.groups![0].condition = check('status', 'eq', 'Готов'); step.config.fallbackEnabled = true;
  process.edges.push({ id: 'else', source: step.id, target: process.nodes[2].id, branch: 'default', title: '' });
  let run = start(process); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationField(run, 'phone', '123'));
  assert.equal(run.status, 'completed'); assert.ok(run.traversedEdges.includes('else'));
});

test('ожидание условий И/ИЛИ и выбор подходящей группы по порядку', () => {
  const process = setup(); const step = process.nodes[1];
  step.config.onNoMatch = 'wait'; step.config.groups![0].condition = check('phone', 'filled');
  const second = newLeadGroup(); second.title = 'Вторая'; second.condition = check('status', 'eq', 'Готов'); second.actions = [{ id: 'notify2', action: 'notify', subject: 'Вторая', message: 'Вторая', recipient: 'HR' }];
  step.config.groups!.push(second); process.edges.push({ id: 'second', source: step.id, target: process.nodes[2].id, branch: second.outputId, title: '' });
  let run = start(process); assert.equal(run.status, 'waiting'); run = drain(updateSimulationField(run, 'status', 'Готов'));
  assert.deepEqual(run.lead.notifications, ['Вторая']); assert.ok(run.traversedEdges.includes('second'));
  const condition = check('phone', 'filled'); condition.children.push({ id: 'other', type: 'rule', field: 'status', operator: 'eq', value: 'Новый' });
  assert.equal(evaluate(condition, lead), false); condition.mode = 'or'; assert.equal(evaluate(condition, lead), true);
});

test('несколько действий: ожидание задачи сохраняет курсор, триггер и уведомление не повторяются', () => {
  const process = setup(); const group = process.nodes[1].config.groups![0];
  group.actions = [group.actions[0], { id: 'task', action: 'task', subject: 'Проверка', owner: 'HR', creator: 'HR', waitForTask: true }, { id: 'next', action: 'set-field', field: 'status', value: 'Готов' }];
  let run = start(process); assert.equal(run.status, 'waiting'); assert.equal(run.lead.notifications.length, 1);
  run = drain(resumePending(roundTrip(run), run.pending[0].id, 'continue'));
  assert.equal(run.status, 'completed'); assert.equal(run.lead.tasks.length, 1); assert.equal(run.lead.notifications.length, 1); assert.equal(run.lead.fields.status, 'Готов');
});

test('связанный триггер смены этапа ждёт настоящий подходящий переход', () => {
  const process = setup(); process.nodes[1].config.activation = { event: 'stage-changed', fromStageId: 'new', stageId: 'done' };
  let run = start(process); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationStage(run, 'new')); assert.equal(run.status, 'waiting');
  run = drain(updateSimulationStage(roundTrip(run), 'done')); assert.equal(run.status, 'completed');
});

test('редактор не склеивает ноды, клонирование переносит точку запуска и ссылки активации', () => {
  const process = setup(); const count = process.nodes.length;
  assert.equal(editorDraft(process).nodes.length, count);
  process.nodes[1].config.activation = { event: 'field-changed', field: 'status' };
  const copy = cloneAutomation(process, undefined, new Map([['status', 'custom-status']]));
  assert.equal(copy.entryNodeId, copy.nodes[0].id); assert.notEqual(copy.entryNodeId, process.entryNodeId);
  assert.equal(copy.nodes[1].config.activation?.field, 'custom-status');
});

test('публикация блокирует удалённый триггер, неизвестные поля, вторую точку Создан лид и недопустимые операторы', () => {
  const process = setup(); assert.deepEqual(validateAutomation(process, ['new', 'done']), []);
  delete process.nodes[0].config.activation; assert.ok(validateAutomation(process, ['new', 'done']).some(issue => issue.message.includes('триггер')));
  process.nodes[0].config.activation = { event: 'lead-created' }; process.nodes[1].config.activation = { event: 'lead-created' };
  assert.ok(validateAutomation(process, ['new', 'done']).some(issue => issue.message.includes('только')));
  process.nodes[1].config.activation = { event: 'field-changed', field: 'deleted' }; assert.ok(validateAutomation(process, ['new', 'done']).some(issue => issue.message.includes('поле')));
});

test('операторы >= <=, не содержит и не входит в набор проверяют значения', () => {
  assert.equal(evaluate(check('age', 'gte', '18'), { ...lead, fields: { age: 18 } }), true);
  assert.equal(evaluate(check('age', 'lte', '18'), { ...lead, fields: { age: 18 } }), true);
  assert.equal(evaluate(check('status', 'notcontains', 'стар'), lead), true);
  assert.equal(evaluate(check('status', 'notin', 'Готов,Закрыт'), lead), true);
  assert.equal(evaluate(check('status', 'notin', 'Новый,Закрыт'), lead), false);
});

import { migrateLegacy } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { setField } from '../../../../lib/hrm/commands.ts';
import { completeTask, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { REVIEW_FUNNEL, REVIEW_OWNER, RESULT_FIELD, SUITABLE_FIELD } from '../../../../lib/automation/candidate-review.ts';
import { fieldDependencies, readField } from '../../../../lib/hrm/custom-fields.ts';
import { publishAutomation } from '../../../../lib/automation/storage.ts';

test('опубликованный триггер запускается только когда пользовательское поле изменилось на «Нет»', () => {
  let state = migrateLegacy(() => null);
  const process = setup();
  process.nodes[0].config.activation = { event: 'field-changed', field: SUITABLE_FIELD, fieldCondition: { op: 'equal', value: 'false' } };
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  funnel.automations = [];
  publishAutomation(state, funnel.id, process, null);
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, funnel.id, { name: 'Проверка оператора', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  const runCount = () => Object.values(state.runs!).filter(run => run.automationId === process.id).length;
  assert.equal(runCount(), 0);
  for (const [field, value, expected] of [[RESULT_FIELD, 'Проверка', 0], [SUITABLE_FIELD, true, 0], [SUITABLE_FIELD, false, 1], [SUITABLE_FIELD, false, 1]] as const) {
    state = JSON.parse(JSON.stringify(state));
    before = structuredClone(state);
    setField(state, leadId, field, value);
    reconcileAutomations(before, state);
    assert.equal(runCount(), expected);
  }
});

for (const fieldMode of ['filled', 'changed'] as const) test(`рабочие данные: ${fieldMode}, ожидание условий, задача и уведомление после перезагрузки без дублей`, () => {
  let state = migrateLegacy(() => null);
  const process = setup(); const node = process.nodes[1];
  node.config.activation = { event: 'field-changed', field: SUITABLE_FIELD, fieldMode };
  node.config.onNoMatch = 'wait'; node.config.groups![0].condition = check(SUITABLE_FIELD, 'eq', 'false');
  node.config.groups![0].actions = [
    { id: 'owner', action: 'assign-owner', owner: REVIEW_OWNER },
    { id: 'task', action: 'task', subject: 'Тест универсального блока', creator: '{{owner}}', owner: '{{owner}}', waitForTask: true, plannedMinutes: 75, important: true, allowDeadlineChange: true, tags: ['Проверка'] },
    { id: 'field', action: 'set-field', field: RESULT_FIELD, typedValue: 'Проверен' },
    { id: 'notification', action: 'notify', recipient: '{{owner}}', subject: 'Готово', message: `{{${RESULT_FIELD}}}` },
  ];
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!; funnel.automations = [];
  publishAutomation(state, funnel.id, process, null);
  assert.ok(fieldDependencies(state, SUITABLE_FIELD).some(item => item.includes(node.title)));
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, { name: 'Тест стандартной ноды', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  assert.equal(Object.values(state.runs!).length, 1); assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
  state = JSON.parse(JSON.stringify(state)); before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, true); reconcileAutomations(before, state);
  assert.equal(Object.values(state.tasks!).length, 0); assert.equal(Object.values(state.runs!).length, 1);
  state = JSON.parse(JSON.stringify(state)); before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, false); reconcileAutomations(before, state);
  const task = Object.values(state.tasks!)[0]; assert.ok(task); assert.equal(task.plannedMinutes, 75);
  assert.equal(task.important, true); assert.equal(Object.values(state.notifications!).length, 0);
  state = JSON.parse(JSON.stringify(state)); before = structuredClone(state);
  completeTask(state, task.id); reconcileAutomations(before, state);
  assert.equal(readField(state, state.leads[leadId], RESULT_FIELD), 'Проверен');
  assert.equal(Object.values(state.notifications!)[0].text, 'Проверен');
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'completed');
  before = structuredClone(state); setField(state, leadId, SUITABLE_FIELD, false); reconcileAutomations(before, state);
  assert.equal(Object.values(state.tasks!).length, 1); assert.equal(Object.values(state.notifications!).length, 1);
});

for (const decision of [true, false]) test(`демонстрационный процесс после адаптации стандартных нод: решение ${decision}, параллельные задачи, И, этап и результат`, () => {
  let state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  for (const saved of [...funnel.automations!]) publishAutomation(state, funnel.id, editorDraft(saved), JSON.stringify(saved));
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, { name: 'Тест пресетов', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  const tasks = Object.values(state.tasks!); assert.equal(tasks.length, 2); assert.equal(Object.values(state.notifications!).length, 1);
  before = structuredClone(state); completeTask(state, tasks[1].id); reconcileAutomations(before, state);
  assert.equal(Object.values(state.notifications!).length, 1);
  before = structuredClone(state); completeTask(state, tasks[0].id); reconcileAutomations(before, state);
  assert.equal(Object.values(state.notifications!).length, 2);
  state = JSON.parse(JSON.stringify(state)); before = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, decision); reconcileAutomations(before, state);
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:${decision ? 1 : 2}`);
  assert.equal(readField(state, state.leads[leadId], RESULT_FIELD), decision ? 'Одобрен' : undefined);
  assert.equal(Object.values(state.notifications!).length, 3);
  assert.ok(Object.values(state.runs!).every(run => run.simulation.status === 'completed'));
});

test('карточка ВЫХОД направляет только в выбранный порт; удалённый выбор блокирует публикацию', () => {
  const process = setup(); const node = process.nodes[1];
  node.outputs = [...ports(node), { id: 'alternative', title: 'Другой путь', branch: node.config.groups![0].outputId }];
  process.edges.push({ id: 'alternative-edge', source: node.id, target: process.nodes[2].id, branch: 'alternative', title: '' });
  node.config.groups![0].outputPortId = 'alternative';
  assert.deepEqual(validateAutomation(process, ['new', 'done']), []);
  let run = start(process); assert.equal(run.status, 'completed');
  assert.ok(run.traversedEdges.includes('alternative-edge')); assert.equal(run.traversedEdges.includes(`out-${node.config.groups![0].outputId}`), false);
  const copy = cloneAutomation(process); assert.equal(copy.nodes[1].config.groups![0].outputPortId, 'alternative');
  node.outputs = node.outputs.filter(port => port.id !== 'alternative'); process.edges = process.edges.filter(edge => edge.id !== 'alternative-edge');
  assert.ok(validateAutomation(process, ['new', 'done']).some(issue => issue.message.includes('выход группы')));
});

test('первый пустой пресет резервирует точку запуска; событие обязательно до публикации', () => {
  const process = setup(); process.nodes = []; process.edges = []; delete process.entryNodeId;
  const node = createPreset('lead', { x: 0, y: 0 }, process); process.nodes = [node]; process.entryNodeId = node.id;
  assert.deepEqual(node.inputs, []);
  assert.ok(validateAutomation(process, ['new']).some(issue => issue.message.includes('триггер')));
  assert.equal(entryNodes(process)[0].id, node.id);
});

test('клонирование условий по набору этапов обновляет каждый ID для входит/не входит', () => {
  for (const operator of ['in', 'notin']) {
    const process = setup(); process.nodes[1].config.groups![0].condition = check('stage', operator, 'new,done');
    const copy = cloneAutomation(process, new Map([['new', 'copy-new'], ['done', 'copy-done']]));
    const rule = copy.nodes[1].config.groups![0].condition!.children[0];
    assert.equal(rule.type === 'rule' && rule.value, 'copy-new,copy-done');
    assert.deepEqual(validateAutomation(copy, ['copy-new', 'copy-done']), []);
  }
});

test('журнал группы показывает поле, оператор и значение без технического JSON', () => {
  const process = setup(); process.nodes[1].config.groups![0].condition = check('status', 'eq', 'Новый');
  const run = start(process); const message = run.log.find(item => item.nodeId === process.nodes[1].id && item.message.includes('Проверка:'))!.message;
  assert.ok(message.includes('Статус')); assert.ok(message.includes('Равно')); assert.ok(message.includes('Новый'));
  assert.equal(message.includes('"type":"rule"'), false);
});
