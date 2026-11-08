import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createAutomation,
  createNode,
  newGroup,
  type Automation,
  type BlockKind,
} from '../../../../lib/automation/model.ts';
import { autoLayout, demoAutomation, demoLeads } from '../../../../lib/automation/demo.ts';
import {
  evaluate,
  resumePending,
  startSimulation,
  stepSimulation,
  stopSimulation,
  type Simulation,
} from '../../../../lib/automation/runtime.ts';
import { connectionIssue, validateAutomation } from '../../../../lib/automation/validate.ts';
import { saveAutomation } from '../../../../lib/automation/storage.ts';
import { cloneAutomation } from '../../../../lib/automation/clone.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { duplicateFunnel } from '../../../../lib/hrm/funnels.ts';

const event = { kind: 'lead-created' as const, field: 'phone', at: '2026-11-08T12:00:00Z' };
const stages = ['new', 'interview'];
function drain(run: Simulation) {
  for (let i = 0; i < 100 && run.status === 'running'; i++) run = stepSimulation(run);
  return run;
}
function linear(kinds: BlockKind[]) {
  const process = createAutomation();
  process.nodes = kinds.map((kind, index) => createNode(kind, { x: 0, y: index * 200 }));
  process.edges = process.nodes.slice(1).map((node, index) => ({
    id: crypto.randomUUID(),
    source: process.nodes[index].id,
    target: node.id,
    branch: 'next',
    title: '',
  }));
  return process;
}

test('демо-сценарий корректен, ветки контактов и резюме выполняют разные действия', () => {
  const process = demoAutomation(stages);
  assert.deepEqual(validateAutomation(process, stages), []);
  const inputs = demoLeads('new');
  const original = structuredClone(inputs);
  const full = drain(startSimulation(process, inputs[0], event, stages));
  assert.equal(full.status, 'completed');
  assert.equal(full.lead.stageId, 'interview');
  assert.equal(full.lead.fields.owner, 'Анна Смирнова');
  assert.equal(full.lead.notifications.length, 1);
  assert.ok(full.log.some((entry) => entry.message.includes('2 из 2')));
  const missing = drain(startSimulation(process, inputs[1], event, stages));
  assert.equal(missing.status, 'completed');
  assert.equal(missing.lead.tasks.length, 1);
  assert.equal(missing.lead.stageId, 'new');
  const noResume = drain(startSimulation(process, inputs[2], event, stages));
  assert.equal(noResume.lead.tasks[0], 'Запросить резюме кандидата');
  assert.deepEqual(inputs, original);
  assert.equal(full.initialLead.fields.owner, '');
});

test('AND/OR, вложенные группы, пустые и числовые значения', () => {
  const lead = demoLeads('new')[0];
  const group = newGroup();
  group.children.push({ id: 'age', type: 'rule', field: 'age', operator: 'gt', value: '20' });
  assert.equal(evaluate(group, lead), true);
  group.children.push({
    id: 'email',
    type: 'group',
    mode: 'or',
    children: [
      { id: 'one', type: 'rule', field: 'email', operator: 'contains', value: 'example' },
      { id: 'two', type: 'rule', field: 'documents', operator: 'empty', value: '' },
    ],
  });
  assert.equal(evaluate(group, lead), true);
  lead.fields.age = '';
  assert.equal(evaluate(group, lead), false);
});

test('WAIT останавливает ветку, виртуальное время продолжается явно', () => {
  const process = linear(['start', 'wait', 'end']);
  process.nodes[1].config.minutes = 5;
  const run = drain(startSimulation(process, demoLeads('new')[0], event, stages));
  assert.equal(run.status, 'waiting');
  assert.equal(run.pending.length, 1);
  const resumed = drain(resumePending(run, run.pending[0].id, 'continue'));
  assert.equal(resumed.status, 'completed');
  assert.equal(resumed.clock - run.clock, 300000);
  assert.equal(run.status, 'waiting');
});

test('WAIT события и APPROVAL требуют ручной реакции, отклонение ведёт по своей ветке', () => {
  const process = linear(['start', 'wait', 'approval', 'end']);
  const [, wait, approval, end] = process.nodes;
  wait.config = { waitMode: 'event', event: 'field-changed' };
  approval.config = { owner: 'HR', message: 'Проверить кандидата' };
  process.edges.find((edge) => edge.source === approval.id)!.branch = 'approved';
  const rejected = createNode('end', { x: 400, y: 600 });
  process.nodes.push(rejected);
  process.edges.push({
    id: 'reject',
    source: approval.id,
    target: rejected.id,
    branch: 'rejected',
    title: '',
  });
  let run = drain(startSimulation(process, demoLeads('new')[0], event, stages));
  assert.equal(run.pending[0].kind, 'event');
  run = drain(resumePending(run, run.pending[0].id, 'continue'));
  assert.equal(run.pending[0].kind, 'approval');
  assert.deepEqual(resumePending(run, run.pending[0].id, 'continue'), run);
  run = drain(resumePending(run, run.pending[0].id, 'rejected'));
  assert.equal(run.status, 'completed');
  assert.ok(run.completedNodes.includes(rejected.id));
  assert.ok(!run.completedNodes.includes(end.id));
});

test('SWITCH выбирает совпадение или ветку Иначе', () => {
  const process = linear(['start', 'switch', 'end']);
  const node = process.nodes[1];
  node.config = { field: 'status', cases: [{ id: 'new-status', value: 'Новый', title: 'Новый' }] };
  process.edges[1].branch = 'new-status';
  const fallback = createNode('end', { x: 400, y: 400 });
  process.nodes.push(fallback);
  process.edges.push({ id: 'fallback', source: node.id, target: fallback.id, branch: 'default', title: '' });
  const lead = demoLeads('new')[0];
  assert.ok(
    drain(startSimulation(process, lead, event, stages)).completedNodes.includes(process.nodes[2].id),
  );
  lead.fields.status = 'Другой';
  assert.ok(drain(startSimulation(process, lead, event, stages)).completedNodes.includes(fallback.id));
});

test('валидация блокирует циклы, несовместимые порты, неполные условия и отсутствующие этапы', () => {
  const process = demoAutomation(stages);
  const before = structuredClone(process);
  process.edges.push({
    id: 'cycle',
    source: process.nodes.at(-1)!.id,
    target: process.nodes[0].id,
    branch: 'next',
    title: '',
  });
  const errors = validateAutomation(process, stages);
  assert.ok(errors.some((issue) => issue.message.includes('цикл')));
  assert.ok(errors.some((issue) => issue.message.includes('Несовместимые')));
  assert.throws(() => startSimulation(process, demoLeads('new')[0], event, stages), /ошибки/);
  const condition = before.nodes.find((node) => node.kind === 'condition')!;
  condition.config.condition!.children = [];
  assert.ok(validateAutomation(before, stages).some((issue) => issue.nodeId === condition.id));
  assert.ok(
    validateAutomation(demoAutomation(stages), ['new']).some((issue) =>
      issue.message.includes('этап отсутствует'),
    ),
  );
});

test('объединение ждёт завершения всех веток, в том числе ожидающей', () => {
  const process = demoAutomation(stages);
  const notification = process.nodes.find((node) => node.title === 'Сообщить о кандидате')!;
  notification.kind = 'wait';
  notification.config = { waitMode: 'duration', minutes: 1 };
  const run = drain(startSimulation(process, demoLeads('new')[0], event, stages));
  assert.equal(run.status, 'waiting');
  const join = process.nodes.find((node) => node.kind === 'parallel-join')!;
  const successor = process.edges.find((edge) => edge.source === join.id)!.id;
  assert.ok(!run.traversedEdges.includes(successor));
  const complete = drain(resumePending(run, run.pending[0].id, 'continue'));
  assert.equal(complete.status, 'completed');
  assert.equal(complete.traversedEdges.filter((id) => id === successor).length, 1);
});

test('триггеры учитывают тип события, поле и время', () => {
  const process = linear(['start', 'trigger', 'end']);
  const lead = demoLeads('new')[0];
  const trigger = process.nodes[1];
  trigger.config = { event: 'field-filled', field: 'phone' };
  assert.equal(drain(startSimulation(process, lead, event, stages)).status, 'stopped');
  assert.equal(
    drain(startSimulation(process, lead, { ...event, kind: 'field-filled' }, stages)).status,
    'completed',
  );
  trigger.config = { event: 'time', scheduledAt: '2026-11-09T12:00:00Z' };
  assert.equal(drain(startSimulation(process, lead, { ...event, kind: 'time' }, stages)).status, 'stopped');
  assert.equal(
    drain(startSimulation(process, lead, { ...event, kind: 'time', at: '2026-11-10T12:00:00Z' }, stages))
      .status,
    'completed',
  );
});

test('сохранение, JSON, конкурентное изменение и изоляция воронок', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const other = structuredClone(state.funnels[1]);
  const process = demoAutomation(funnel.stages.map((stage) => stage.id));
  saveAutomation(state, funnel.id, process, null);
  assert.deepEqual(state.funnels[1], other);
  const restored = JSON.parse(JSON.stringify(state));
  assert.deepEqual(restored.funnels[0].automations[0], process);
  const expected = JSON.stringify(process);
  process.name = 'Обновлённый';
  saveAutomation(state, funnel.id, process, expected);
  const before = structuredClone(state);
  assert.throws(() => saveAutomation(state, funnel.id, process, expected), /другом окне/);
  assert.deepEqual(state, before);
  // An incomplete process is a valid saved draft.
  const draft = createAutomation();
  draft.nodes[1].config = {};
  saveAutomation(state, funnel.id, draft, null);
  assert.ok(validateAutomation(draft, stages).length);
});

test('копирование воронки обновляет ссылки автоматизации на её этапы, выравнивание сверху вниз', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const process = demoAutomation(funnel.stages.map((stage) => stage.id));
  funnel.automations = [process];
  duplicateFunnel(state, funnel.id);
  const copy = state.funnels.at(-1)!;
  const automation = copy.automations![0];
  assert.notEqual(automation.id, process.id);
  assert.ok(automation.nodes.every((node) => !process.nodes.some((original) => original.id === node.id)));
  assert.deepEqual(
    validateAutomation(
      automation,
      copy.stages.map((stage) => stage.id),
    ),
    [],
  );
  const layout = autoLayout(process);
  for (const edge of layout.edges)
    assert.ok(
      layout.nodes.find((node) => node.id === edge.source)!.position.y <
        layout.nodes.find((node) => node.id === edge.target)!.position.y,
    );
});

test('остановка сохраняет журнал, перезапуск использует исходный снимок, исполнение фиксирует схему', () => {
  const process = demoAutomation(stages);
  const lead = demoLeads('new')[0];
  const initial = startSimulation(process, lead, event, stages);
  process.nodes = [];
  const run = drain(initial);
  assert.equal(run.status, 'completed');
  const stopped = stopSimulation(run);
  assert.deepEqual(stopped.log, run.log);
  const restarted = startSimulation(initial.process, lead, event, stages);
  assert.equal(restarted.lead.fields.owner, '');
  assert.equal(restarted.log.length, 0);
});

test('изменение полей и числового возраста выполняется в снимке', () => {
  const process = linear(['start', 'action', 'action', 'end']);
  process.nodes[1].config = { action: 'set-field', field: 'age', value: '30' };
  process.nodes[2].config = { action: 'set-field', field: 'status', value: 'Проверен' };
  const lead = demoLeads('new')[0];
  const run = drain(startSimulation(process, lead, event, stages));
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.fields.age, 30);
  assert.equal(run.lead.fields.status, 'Проверен');
  assert.equal(lead.fields.age, 25);
});

test('вложенные параллельные ветки объединяются на своих барьерах', () => {
  const process = demoAutomation(stages);
  const owner = process.nodes.find((node) => node.title === 'Назначить HR')!;
  const successor = process.edges.find((edge) => edge.source === owner.id)!;
  const split = createNode('parallel-split', { x: 0, y: 0 });
  const join = createNode('parallel-join', { x: 0, y: 0 });
  const a = createNode('action', { x: 0, y: 0 });
  a.config = { action: 'notify', message: 'A' };
  const b = createNode('action', { x: 0, y: 0 });
  b.config = { action: 'notify', message: 'B' };
  split.config.joinId = join.id;
  process.nodes.push(split, join, a, b);
  process.edges = process.edges.filter((edge) => edge.id !== successor.id);
  const pairs = [
    [owner.id, split.id],
    [split.id, a.id],
    [split.id, b.id],
    [a.id, join.id],
    [b.id, join.id],
    [join.id, successor.target],
  ];
  for (const [source, target] of pairs)
    process.edges.push({ id: crypto.randomUUID(), source, target, branch: 'next', title: '' });
  assert.deepEqual(validateAutomation(process, stages), []);
  const run = drain(startSimulation(process, demoLeads('new')[0], event, stages));
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.notifications.length, 3);
  assert.deepEqual(run.arrivals, {});
});

test('ссылки на этапы в группах условий и SWITCH переносятся при копировании', () => {
  const process = demoAutomation(stages);
  const condition = process.nodes.find((node) => node.kind === 'condition')!;
  condition.config.condition!.children[0] = {
    id: 'stage',
    type: 'rule',
    field: 'stage',
    operator: 'eq',
    value: 'new',
  };
  const copied = cloneAutomation(
    process,
    new Map([
      ['new', 'copy-new'],
      ['interview', 'copy-interview'],
    ]),
  );
  const rule = copied.nodes.find((node) => node.kind === 'condition')!.config.condition!.children[0];
  assert.equal(rule.type === 'rule' && rule.value, 'copy-new');
  assert.equal(
    copied.nodes.find((node) => node.kind === 'stage-transition')!.config.stageId,
    'copy-interview',
  );
});

test('правило этапа запускается от заполнения выбранного поля без отдельного блока Начало', async () => {
  const { fieldToStageAutomation, entryNodes } = await import('../../../../lib/automation/model.ts');
  const process = fieldToStageAutomation('phone', 'interview', 'Интервью');
  process.sourceStageId = 'new';
  assert.equal(process.nodes.length, 2);
  assert.equal(entryNodes(process)[0].kind, 'automation');
  assert.deepEqual(validateAutomation(process, stages), []);
  const lead = demoLeads('new')[0];
  const filledEvent = { ...event, kind: 'field-filled' as const, field: 'phone' };
  const run = drain(startSimulation(process, lead, filledEvent, stages));
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.stageId, 'interview');
  lead.stageId = 'interview';
  const outside = drain(startSimulation(process, lead, filledEvent, stages));
  assert.equal(outside.status, 'stopped');
  lead.stageId = 'new';
  lead.fields.phone = '';
  assert.equal(drain(startSimulation(process, lead, filledEvent, stages)).status, 'stopped');
  assert.equal(
    drain(startSimulation(process, demoLeads('new')[0], { ...filledEvent, field: 'email' }, stages)).status,
    'stopped',
  );
  assert.ok(
    validateAutomation(process, ['interview']).some((issue) => issue.message.includes('Этап запуска')),
  );
});

test('в одном блоке триггеры объединены ИЛИ, действия исполняются в заданном порядке', async () => {
  const { fieldToStageAutomation } = await import('../../../../lib/automation/model.ts');
  const process = fieldToStageAutomation('phone', 'interview', 'Интервью');
  const node = process.nodes[0];
  node.config.triggers!.push({ id: 'email', event: 'field-filled', field: 'email' });
  node.config.actions!.unshift({ id: 'assign', action: 'assign-owner', owner: 'HR 1' });
  node.config.actions!.push({ id: 'replace', action: 'assign-owner', owner: 'HR 2' });
  assert.deepEqual(validateAutomation(process, stages), []);
  const run = drain(
    startSimulation(process, demoLeads('new')[0], { ...event, kind: 'field-filled', field: 'email' }, stages),
  );
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.fields.owner, 'HR 2');
  assert.equal(run.lead.stageId, 'interview');
  assert.equal(run.log.filter((entry) => entry.message.includes('Ответственный')).length, 2);
  const noMatch = drain(startSimulation(process, demoLeads('new')[0], event, stages));
  assert.equal(noMatch.status, 'stopped');
  assert.equal(noMatch.lead.fields.owner, '');
  node.config.actions = [];
  assert.ok(validateAutomation(process, stages).some((issue) => issue.message.includes('действие')));
});

test('учебная воронка содержит шесть этапов и рабочее правило, добавляется в сохранённые данные однократно', async () => {
  const { ensureHiringDemo, HIRING_DEMO_ID } = await import('../../../../lib/automation/hiring-demo.ts');
  const { migrateLegacy, STORAGE_KEY } = await import('../../../../lib/hrm/migrate.ts');
  const state = createSeed();
  state.funnels = state.funnels.filter((funnel) => funnel.id !== HIRING_DEMO_ID);
  const restored = migrateLegacy((key) => (key === STORAGE_KEY ? JSON.stringify(state) : null));
  const funnel = restored.funnels.find((item) => item.id === HIRING_DEMO_ID)!;
  assert.equal(funnel.stages.length, 6);
  const process = funnel.automations![0];
  assert.equal(process.nodes[0].kind, 'automation');
  const ids = funnel.stages.map((stage) => stage.id);
  assert.deepEqual(validateAutomation(process, ids), []);
  const run = drain(
    startSimulation(process, demoLeads(ids[0])[0], { ...event, kind: 'field-filled', field: 'resume' }, ids),
  );
  assert.equal(run.lead.stageId, ids[1]);
  funnel.stages[0].title = 'Мой отклик';
  ensureHiringDemo(restored);
  assert.equal(restored.funnels.filter((item) => item.id === HIRING_DEMO_ID).length, 1);
  assert.equal(funnel.stages[0].title, 'Мой отклик');
});
