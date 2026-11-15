import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, newLeadGroup, ports, type Automation, type ConditionGroup } from '../../../../lib/automation/model.ts';
import { demoLeads } from '../../../../lib/automation/demo.ts';
import { resumePending, startSimulation, stepSimulation, updateSimulationField, updateSimulationStage, type Simulation } from '../../../../lib/automation/runtime.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import { editorDraft } from '../../../../lib/automation/editor-draft.ts';
import { cloneAutomation } from '../../../../lib/automation/clone.ts';
import { migrateLegacy } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { completeTask, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { REVIEW_FUNNEL, REVIEW_OWNER, RESULT_FIELD } from '../../../../lib/automation/candidate-review.ts';
import { fieldDependencies, readField } from '../../../../lib/hrm/custom-fields.ts';
import { validateTransferTargets } from '../../../../lib/automation/storage.ts';

const event = { kind: 'lead-created' as const, field: '', at: '2026-11-11T09:00:00Z' };
function drain(run: Simulation) { for (let i = 0; i < 100 && run.status === 'running'; i++) run = stepSimulation(run); return run; }
function wire(process: Automation) {
  const [start, lead, end] = process.nodes;
  process.edges = [{ id: 'entry', source: start.id, target: lead.id, branch: 'next', title: '' }, ...ports(lead).map(port => ({ id: port.id, source: lead.id, target: end.id, branch: port.id, title: '' }))];
  return process;
}
const condition = (field: string, value: string, operator: 'eq' | 'empty' = 'eq'): ConditionGroup => ({ id: 'conditions', type: 'group', mode: 'and', children: [{ id: 'check', type: 'rule', field, operator, value }] });
function run(process: Automation) { return drain(startSimulation(process, demoLeads('new')[0], event, ['new', 'interview'])); }

test('Лид: действия последовательны, задача сохраняет позицию после перезагрузки и не повторяется', () => {
  const process = createAutomation();
  const group = process.nodes[1].config.groups![0];
  group.actions = [
    { id: 'owner', action: 'assign-owner', owner: 'Анна Смирнова' },
    { id: 'task', action: 'task', subject: 'Проверить', creator: 'Анна Смирнова', owner: 'Анна Смирнова', waitForTask: true },
    { id: 'field', action: 'set-field', field: 'status', value: 'Проверен' },
    { id: 'notify', action: 'notify', subject: 'Готово', message: 'Проверено', recipient: '{{owner}}' },
  ];
  assert.deepEqual(validateAutomation(process, ['new', 'interview']), []);
  const waiting = run(process);
  assert.equal(waiting.status, 'waiting');
  assert.equal(waiting.lead.tasks.length, 1);
  assert.equal(waiting.lead.fields.owner, 'Анна Смирнова');
  assert.equal(waiting.lead.fields.status, 'Новый');
  assert.equal(waiting.lead.notifications.length, 0);
  const reloaded = { ...JSON.parse(JSON.stringify(waiting)), fired: new Set<string>() } as Simulation;
  const resumed = drain(resumePending(reloaded, reloaded.pending[0].id, 'continue'));
  assert.equal(resumed.status, 'completed');
  assert.equal(resumed.lead.tasks.length, 1);
  assert.equal(resumed.lead.fields.status, 'Проверен');
  assert.deepEqual(resumed.lead.notifications, ['Проверено']);
  assert.deepEqual(resumePending(resumed, waiting.pending[0].id, 'continue'), resumed);
});

test('группы: first выбирает одну, all фиксирует подходящие при входе и проходит несколько выходов', () => {
  const process = createAutomation(); const lead = process.nodes[1];
  const first = lead.config.groups![0]; first.condition = condition('owner', '', 'empty');
  first.actions = [{ id: 'owner', action: 'assign-owner', owner: 'Анна Смирнова' }];
  const second = { ...newLeadGroup(), title: 'Контакты', condition: condition('owner', '', 'empty'), actions: [{ id: 'n', action: 'notify' as const, subject: 'Второй', message: 'Вторая группа', recipient: '{{owner}}' }] };
  lead.config.groups!.push(second);
  wire(process);
  assert.equal(run(process).lead.notifications.length, 0);
  lead.config.groupMode = 'all';
  const result = run(process);
  assert.deepEqual(result.lead.notifications, ['Вторая группа']);
  assert.ok(result.traversedEdges.includes(first.outputId));
  assert.ok(result.traversedEdges.includes(second.outputId));
  first.condition = condition('status', 'Невозможно'); second.condition = condition('status', 'Тоже невозможно');
  const fallback = run(process);
  assert.ok(fallback.traversedEdges.includes('default'));
  assert.equal(fallback.lead.notifications.length, 0);
});

test('ожидание нескольких задач в разных группах all продолжает каждое действие ровно один раз', () => {
  const process = createAutomation(); const lead = process.nodes[1]; lead.config.groupMode = 'all';
  lead.config.groups = ['Первая', 'Вторая'].map(title => ({ ...newLeadGroup(), title, actions: [{ id: title, action: 'task', subject: title, owner: 'HR', creator: 'HR', waitForTask: true }] }));
  wire(process);
  let result = run(process);
  assert.deepEqual(result.lead.tasks, ['Первая']);
  result = drain(resumePending(result, result.pending[0].id, 'continue'));
  assert.deepEqual(result.lead.tasks, ['Первая', 'Вторая']);
  assert.equal(result.status, 'waiting');
  result = drain(resumePending(result, result.pending[0].id, 'continue'));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.lead.tasks, ['Первая', 'Вторая']);
});

test('ожидание до условия проверяет текущие данные и просыпается только при выполнении', () => {
  const process = createAutomation(); const wait = process.nodes[1]; wait.kind = 'wait';
  wait.config = { waitMode: 'condition', condition: condition('status', 'Готово') }; wire(process);
  let result = run(process);
  assert.equal(result.pending[0].kind, 'condition');
  assert.equal(resumePending(result, result.pending[0].id, 'continue'), result);
  result = updateSimulationField(result, 'phone', '+70000000000');
  assert.equal(result.status, 'waiting');
  result = drain(updateSimulationField(result, 'status', 'Готово'));
  assert.equal(result.status, 'completed');
  wait.config.condition = condition('stage', 'interview');
  result = drain(updateSimulationStage(run(process), 'interview'));
  assert.equal(result.status, 'completed');
});

test('ожидание до даты пропускает прошедшую дату и хранит точное время будущей', () => {
  const process = createAutomation(); const wait = process.nodes[1]; wait.kind = 'wait'; wait.config = { waitMode: 'date', scheduledAt: '2026-11-11T10:00:00Z' }; wire(process);
  let result = run(process);
  assert.equal(result.pending[0].due, Date.parse(wait.config.scheduledAt!));
  result = drain(resumePending(result, result.pending[0].id, 'continue'));
  assert.equal(result.clock, Date.parse(wait.config.scheduledAt!));
  assert.equal(result.status, 'completed');
  wait.config.scheduledAt = '2026-11-11T08:00:00Z';
  assert.equal(run(process).status, 'completed');
});

test('редактор адаптирует старые действия без склеивания нод, сохраняя опубликованный снимок', () => {
  const process = createAutomation(); const [start, , end] = process.nodes;
  const first = createNode('assign-owner', { x: 0, y: 0 }); first.config.owner = 'HR';
  const second = createNode('action', { x: 0, y: 0 }); second.config = { action: 'notify', message: 'Привет' };
  process.nodes = [start, first, second, end];
  process.edges = process.nodes.slice(1).map((node, index) => ({ id: String(index), source: process.nodes[index].id, target: node.id, branch: 'next', title: '' }));
  process.published = structuredClone(process);
  const copy = editorDraft(process);
  assert.equal(copy.nodes.length, 4);
  assert.equal(copy.nodes[1].kind, 'lead');
  assert.equal(copy.nodes[1].config.groups![0].actions.length, 1);
  assert.equal(copy.nodes[2].config.groups![0].actions.length, 1);
  assert.deepEqual(copy.published, process.published);
  assert.deepEqual(validateAutomation(copy, ['new', 'interview']), []);
  assert.deepEqual(run(copy).lead.notifications, run(process).lead.notifications);
});

test('копирование ноды Лид переносит поля, шаблоны и этапы во всех группах', () => {
  const process = createAutomation(); const group = process.nodes[1].config.groups![0];
  group.condition = condition('stage', 'new');
  group.actions = [{ id: 'field', action: 'set-field', field: 'custom', value: 'test' }, { id: 'stage', action: 'stage-transition', stageId: 'interview' }, { id: 'notify', action: 'notify', subject: '{{custom}}', message: '{{custom}}' }];
  const copy = cloneAutomation(process, new Map([['new', 'n'], ['interview', 'i']]), new Map([['custom', 'c']]));
  const next = copy.nodes[1].config.groups![0];
  assert.equal(next.actions[0].field, 'c'); assert.equal(next.actions[1].stageId, 'i'); assert.equal(next.actions[2].subject, '{{c}}');
  assert.equal(next.condition!.children[0].type === 'rule' && next.condition!.children[0].value, 'n');
});

function liveSetup(process: Automation) {
  const state = migrateLegacy(() => null);
  const funnel = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!;
  process.published = structuredClone(process);
  funnel.automations = [process];
  return { state, funnel };
}
function createLiveLead(state: ReturnType<typeof migrateLegacy>) {
  const before = structuredClone(state);
  const result = createCandidateLead(state, REVIEW_FUNNEL, { name: 'Тест ноды Лид', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  return result.leadId;
}

test('реальная нода Лид сохраняет задачу, ждёт завершения и выполняет подстановку после изменения поля', () => {
  const process = createAutomation();
  process.nodes[1].config.groups![0].actions = [
    { id: 'owner', action: 'assign-owner', owner: REVIEW_OWNER },
    { id: 'task', action: 'task', subject: 'Проверка', owner: '{{owner}}', creator: '{{owner}}', waitForTask: true },
    { id: 'result', action: 'set-field', field: RESULT_FIELD, typedValue: 'Проверен', value: 'Проверен' },
    { id: 'notify', action: 'notify', recipient: '{{owner}}', subject: 'Результат', message: `{{${RESULT_FIELD}}}` },
  ];
  const { state } = liveSetup(process);
  const leadId = createLiveLead(state);
  const task = Object.values(state.tasks!)[0];
  assert.equal(task.assignee, REVIEW_OWNER);
  assert.equal(Object.values(state.notifications!).length, 0);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
  assert.ok(fieldDependencies(state, RESULT_FIELD).some(item => item.endsWith(`/ ${process.nodes[1].title}`)));
  const hydrated: ReturnType<typeof migrateLegacy> = JSON.parse(JSON.stringify(state));
  const before = structuredClone(hydrated);
  completeTask(hydrated, task.id); reconcileAutomations(before, hydrated);
  assert.equal(Object.values(hydrated.tasks!).length, 1);
  assert.equal(readField(hydrated, hydrated.leads[leadId], RESULT_FIELD), 'Проверен');
  assert.equal(Object.values(hydrated.notifications!)[0]?.text, 'Проверен');
  assert.equal(Object.values(hydrated.runs!)[0].simulation.status, 'completed');
});

test('передача в другую воронку создаёт новое участие и завершает исходный запуск', () => {
  const process = createAutomation(); const end = process.nodes[2];
  end.config = { finishMode: 'funnel', targetFunnelId: 'destination', targetStageId: 'destination:start' };
  const { state, funnel } = liveSetup(process);
  state.funnels.push({ ...structuredClone(funnel), id: 'destination', title: 'Целевая', startStageId: 'destination:start', stages: [{ id: 'destination:start', title: 'Новый', order: 0 }], bindings: [], automations: [] });
  assert.doesNotThrow(() => validateTransferTargets(state, funnel.id, process));
  const leadId = createLiveLead(state);
  const source = state.leads[leadId];
  assert.equal(source.active, false); assert.equal(source.closureReason, 'transferred');
  assert.equal(state.leads[source.transferredToLeadId!].funnelId, 'destination');
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'completed');
  state.funnels.find(funnel => funnel.id === 'destination')!.archived = true;
  assert.throws(() => validateTransferTargets(state, funnel.id, process), /недоступны/);
});

test('передача запускает выбранный процесс и обнаруживает обратную передачу без повторных запусков', () => {
  const process = createAutomation();
  const target = createAutomation(); target.nodes[0] = { ...createNode('field-changed', { x: 0, y: 0 }), id: target.nodes[0].id, config: { event: 'field-changed', field: 'name' } };
  target.nodes[1].config.groups![0].actions = [{ id: 'n', action: 'notify', subject: 'Передан', message: 'Целевой процесс', recipient: REVIEW_OWNER }];
  process.nodes[2].config = { finishMode: 'process', targetProcessId: target.id };
  target.nodes[2].config = { finishMode: 'process', targetProcessId: process.id };
  const { state, funnel } = liveSetup(process);
  target.published = structuredClone(target); funnel.automations!.push(target);
  const leadId = createLiveLead(state);
  assert.equal(Object.keys(state.runs!).length, 2);
  assert.equal(Object.values(state.notifications!).length, 1);
  const targetRun = Object.values(state.runs!).find(run => run.automationId === target.id)!;
  assert.equal(targetRun.leadId, leadId);
  assert.equal(targetRun.simulation.status, 'error');
  assert.ok(targetRun.simulation.log.some(entry => entry.message.includes('цикл передачи')));
});
