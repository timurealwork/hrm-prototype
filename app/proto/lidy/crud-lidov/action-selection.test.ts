import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, type ActionConfig } from '../../../../lib/automation/model.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import { migrateLegacy } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { completeTask, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { publishAutomation } from '../../../../lib/automation/storage.ts';
import { readField } from '../../../../lib/hrm/custom-fields.ts';
import { REVIEW_FUNNEL, REVIEW_OWNER, RESULT_FIELD, SUITABLE_FIELD } from '../../../../lib/automation/candidate-review.ts';

function processFor(actions: ActionConfig[]) {
  const process = createAutomation();
  const node = createNode('automation', { x: 0, y: 0 });
  node.config = { triggers: [{ id: 'created', event: 'lead-created' }], actions };
  const end = createNode('end', { x: 0, y: 200 });
  process.nodes = [node, end];
  process.edges = [{ id: 'next', source: node.id, target: end.id, branch: 'next', title: '' }];
  return process;
}

test('action selector requires a type and validates settings for each supported action', () => {
  for (const action of [undefined, 'assign-owner', 'set-field', 'stage-transition', 'task', 'notify'] as const) {
    const issues = validateAutomation(processFor([{ id: 'action', action }]), ['new', 'done']);
    assert.ok(issues.some(issue => /Действие 1:/.test(issue.message)), `Missing diagnostic for ${action}`);
  }
  assert.deepEqual(validateAutomation(processFor([{ id: 'age', action: 'set-field', field: 'age', typedValue: 0 }]), ['new', 'done']), []);
});

test('automation actions persist all five types, wait for sequential tasks and resume without duplicates', () => {
  let state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  const target = funnel.stages[1].id;
  funnel.automations = [];
  const actions: ActionConfig[] = [
    { id: 'owner', action: 'assign-owner', owner: REVIEW_OWNER },
    { id: 'result', action: 'set-field', field: RESULT_FIELD, typedValue: 'Проверен' },
    { id: 'decision', action: 'set-field', field: SUITABLE_FIELD, typedValue: false },
    ...['Документы', 'Резюме'].map((subject, index): ActionConfig => ({ id: `task-${index}`, action: 'task', subject, message: 'Проверить кандидата', creator: '{{owner}}', owner: '{{owner}}', waitForTask: true, plannedMinutes: 90, important: true, allowDeadlineChange: true, tags: ['Проверка'] })),
    { id: 'notification', action: 'notify', recipient: '{{owner}}', subject: 'Проверки завершены', message: `{{${RESULT_FIELD}}}` },
    { id: 'stage', action: 'stage-transition', stageId: target },
  ];
  publishAutomation(state, funnel.id, processFor(actions), null);
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, funnel.id, { name: 'Тест действий автоматизации', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  assert.equal(state.leads[leadId].owner, REVIEW_OWNER);
  assert.equal(readField(state, state.leads[leadId], RESULT_FIELD), 'Проверен');
  assert.equal(readField(state, state.leads[leadId], SUITABLE_FIELD), false);
  assert.equal(Object.values(state.tasks!).length, 1);
  assert.equal(Object.values(state.notifications!).length, 0);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
  const first = Object.values(state.tasks!)[0];
  assert.equal(first.plannedMinutes, 90);
  assert.equal(first.important, true);
  assert.equal(first.allowDeadlineChange, true);
  assert.deepEqual(first.tags, ['Проверка']);
  for (let index = 0; index < 2; index++) {
    state = JSON.parse(JSON.stringify(state));
    before = structuredClone(state);
    const task = Object.values(state.tasks!).find(task => task.status === 'open')!;
    assert.ok(task);
    completeTask(state, task.id);
    reconcileAutomations(before, state);
    if (index === 0) {
      assert.equal(Object.values(state.notifications!).length, 0);
      assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
    }
  }
  assert.equal(Object.values(state.tasks!).length, 2);
  assert.equal(Object.values(state.notifications!).length, 1);
  assert.equal(Object.values(state.notifications!)[0].text, 'Проверен');
  assert.equal(state.leads[leadId].stageId, target);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'completed');
  before = structuredClone(state);
  reconcileAutomations(before, state, false);
  assert.equal(Object.values(state.tasks!).length, 2);
  assert.equal(Object.values(state.notifications!).length, 1);
});
