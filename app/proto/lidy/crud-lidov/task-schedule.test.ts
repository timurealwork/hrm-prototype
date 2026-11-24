import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, type ActionConfig } from '../../../../lib/automation/model.ts';
import { completeTask, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { ensureOfficeHiring, OFFICE_HIRING_ID } from '../../../../lib/automation/office-hiring.ts';
import { resumePending, startSimulation, stepSimulation } from '../../../../lib/automation/runtime.ts';
import { saveAutomation, publishAutomation } from '../../../../lib/automation/storage.ts';
import { emptyDraft } from '../../../../lib/hrm/drafts.ts';
import { migrateLegacy, STORAGE_KEY } from '../../../../lib/hrm/migrate.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { packWorkspace } from '../../../../lib/hrm/storage.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';

const at = '2026-11-24T08:00:00.000Z';
const ms = Date.parse(at);
const second = 1000;
const day = 86400;
const iso = (time: number) => new Date(time).toISOString();
const task: ActionConfig = { id: 'review', action: 'task', subject: 'Проверить резюме', creator: '{{owner}}', owner: '{{owner}}' };
const notification: ActionConfig = { id: 'notify', action: 'notify', subject: 'Дальше', recipient: '{{owner}}', message: 'Следующее действие' };

function processFor(actions: ActionConfig[]) {
  const process = createAutomation();
  const entry = createNode('lead', { x: 0, y: 0 });
  const end = createNode('end', { x: 320, y: 0 });
  entry.config = { standard: true, activation: { event: 'lead-created' }, fallbackEnabled: false,
    groups: [{ id: 'actions', title: 'Далее', outputId: 'next', actions }] };
  process.entryNodeId = entry.id;
  process.nodes = [entry, end];
  process.edges = [{ id: 'next', source: entry.id, target: end.id, branch: 'next', title: '' }];
  return process;
}

function reload(state: ReturnType<typeof createSeed>) {
  const saved = JSON.stringify(packWorkspace(state));
  return migrateLegacy(key => key === STORAGE_KEY ? saved : null);
}

function publishedHiring() {
  const state = createSeed();
  ensureOfficeHiring(state);
  const funnel = state.funnels.find(item => item.id === OFFICE_HIRING_ID)!;
  return { state, funnel };
}

function createLead(state: ReturnType<typeof createSeed>) {
  const before = structuredClone(state);
  const { leadId } = createCandidateLead(state, OFFICE_HIRING_ID, {
    ...emptyDraft(), name: 'Тест Кандидат', email: 'task-schedule@example.test',
  });
  reconcileAutomations(before, state);
  return leadId;
}

test('варианты создания и дедлайна разрешаются по виртуальному времени, предыдущее действие не повторяется', () => {
  const process = processFor([notification, {
    ...task, taskCreation: { mode: 'duration', seconds: 2 * day }, taskDeadline: { mode: 'duration', seconds: 3 * day },
  }, { ...task, id: 'followup', subject: 'Вторая задача', taskCreation: { mode: 'duration', seconds: day } }]);
  let run = startSimulation(process, { id: 'test', name: 'Тест', stageId: 'new', fields: {}, tasks: [], notifications: [] },
    { kind: 'lead-created', at, field: '' }, ['new']);
  run = stepSimulation(run);
  assert.deepEqual(run.lead.tasks, []);
  assert.equal(run.lead.notifications.length, 1);
  assert.equal(run.pending[0].due, ms + 2 * day * second);
  run = stepSimulation(resumePending(run, run.pending[0].id, 'continue'));
  assert.deepEqual(run.lead.tasks, ['Проверить резюме']);
  assert.equal(run.lead.notifications.length, 1);
  assert.equal(run.effects?.[1].config.deadline, iso(ms + 5 * day * second));
  assert.equal(run.pending[0].due, ms + 3 * day * second);
  run = stepSimulation(resumePending(run, run.pending[0].id, 'continue'));
  assert.deepEqual(run.lead.tasks, ['Проверить резюме', 'Вторая задача']);
  assert.equal(run.effects?.[2].config.deadline, undefined);
  assert.equal(stepSimulation(run).status, 'completed');
});

test('отложенная проверка переживает перезагрузку, не останавливает соседнюю ветку и ждёт ручного завершения', context => {
  context.mock.timers.enable({ apis: ['Date'], now: ms });
  const { state: initial, funnel } = publishedHiring();
  let state = initial;
  const intake = structuredClone(funnel.automations![0]);
  const check = intake.nodes.find(node => node.title === 'Проверить резюме')!.config.groups![0].actions[0];
  check.taskCreation = { mode: 'duration', seconds: 5 };
  check.taskDeadline = { mode: 'duration', seconds: 3 };
  publishAutomation(state, funnel.id, intake, JSON.stringify(funnel.automations![0]));
  const leadId = createLead(state);
  const tasks = () => Object.values(state.tasks ?? {}).filter(item => item.leadId === leadId);
  const run = () => Object.values(state.runs ?? {}).find(record => record.leadId === leadId)!.simulation;
  assert.deepEqual(tasks().map(item => item.title), ['Проверить документы']);
  completeTask(state, tasks()[0].id);
  reconcileAutomations(state, state, false);
  assert.equal(Object.values(run().arrivals)[0].length, 1);

  state = reload(state);
  context.mock.timers.tick(4999);
  reconcileAutomations(state, state, false);
  assert.equal(tasks().length, 1);
  state = reload(state);
  context.mock.timers.tick(3001);
  reconcileAutomations(state, state, false);
  const delayed = tasks().find(item => item.title === check.subject)!;
  assert.equal(delayed.createdAt, iso(ms + 8000));
  assert.equal(delayed.deadline, iso(ms + 11000));
  assert.equal(delayed.status, 'open');

  state = reload(state);
  context.mock.timers.tick(6000);
  reconcileAutomations(state, state, false);
  assert.equal(tasks().length, 2);
  assert.equal(run().pending[0].kind, 'task');
  assert.equal(state.tasks![delayed.id].status, 'open');
  completeTask(state, delayed.id);
  reconcileAutomations(state, state, false);
  assert.ok(run().pending.some(item => item.kind === 'condition'));
  assert.equal(tasks().length, 2);
});

test('абсолютное создание без ожидания, старые даты и редактируемый дедлайн сохраняются', context => {
  context.mock.timers.enable({ apis: ['Date'], now: ms });
  const { state, funnel } = publishedHiring();
  funnel.automations = [];
  const deadline = iso(ms + 6000);
  const process = processFor([{
    ...task, taskCreation: { mode: 'date', at: iso(ms + 5000) }, taskDeadline: { mode: 'date', at: deadline },
    allowDeadlineChange: true, waitForTask: false,
  }, notification, { ...task, id: 'old', subject: 'Старая задача', startsAt: at, endsAt: deadline, deadline }]);
  publishAutomation(state, funnel.id, process, null);
  createLead(state);
  assert.deepEqual(Object.values(state.tasks!), []);
  assert.deepEqual(Object.values(state.notifications!), []);
  context.mock.timers.tick(8000);
  reconcileAutomations(state, state, false);
  const [current, old] = Object.values(state.tasks!);
  assert.equal(current.status, 'open');
  assert.equal(current.deadline, deadline);
  assert.equal(current.allowDeadlineChange, true);
  current.deadline = iso(ms + 20000);
  reconcileAutomations(state, state, false);
  assert.equal(reload(state).tasks![current.id].deadline, iso(ms + 20000));
  assert.equal(old.createdAt, iso(ms + 8000));
  assert.equal(old.deadline, deadline);
  assert.equal(old.startsAt, at);
  assert.equal(old.endsAt, deadline);
  assert.equal(Object.values(state.notifications!).length, 1);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'completed');
});

test('неполное расписание сохраняется в черновике, публикация указывает проблемное поле', () => {
  const { state, funnel } = publishedHiring();
  for (const [config, issue] of [
    [{ taskCreation: { mode: 'date' } }, /Когда создать задачу/],
    [{ taskDeadline: { mode: 'duration', seconds: 0 } }, /Крайний срок/],
    [{ taskCreation: { mode: 'date', at: iso(ms + 1000) }, taskDeadline: { mode: 'date', at } }, /раньше запланированного/],
  ] as const) {
    const process = processFor([{ ...task, ...config }]);
    saveAutomation(state, funnel.id, process, null);
    assert.throws(() => publishAutomation(state, funnel.id, process, JSON.stringify(process)), issue);
  }
});
