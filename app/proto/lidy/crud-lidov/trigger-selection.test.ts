import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, type TriggerConfig, type SimulationEvent } from '../../../../lib/automation/model.ts';
import { demoLeads } from '../../../../lib/automation/demo.ts';
import { startSimulation, stepSimulation } from '../../../../lib/automation/runtime.ts';
import { validateAutomation } from '../../../../lib/automation/validate.ts';
import { cloneAutomation } from '../../../../lib/automation/clone.ts';

const stages = ['new', 'interview'];
const at = '2026-11-13T12:00:00Z';
function processFor(trigger: TriggerConfig) {
  const process = createAutomation();
  const node = createNode('automation', { x: 0, y: 0 });
  node.config = { triggers: [trigger], actions: [{ id: 'owner', action: 'assign-owner', owner: 'HR' }] };
  const end = createNode('end', { x: 0, y: 200 });
  process.nodes = [node, end];
  process.edges = [{ id: 'edge', source: node.id, target: end.id, branch: 'next', title: '' }];
  return process;
}
function execute(trigger: TriggerConfig, event: SimulationEvent) {
  // Persist/reload uses the selected event as-is, including stage filters.
  const process = JSON.parse(JSON.stringify(processFor(trigger)));
  let run = startSimulation(process, demoLeads('new')[0], event, stages);
  for (let index = 0; index < 20 && run.status === 'running'; index++) run = stepSimulation(run);
  return run;
}

test('unselected trigger type blocks publication with an event diagnostic', () => {
  const issues = validateAutomation(processFor({ id: 'trigger' }), stages);
  assert.ok(issues.some(issue => /Триггер 1:.*событие/.test(issue.message)));
});

test('selected field-change trigger stays event-based and ignores other fields/events', () => {
  const trigger: TriggerConfig = { id: 'trigger', event: 'field-changed', field: 'resume' };
  const matching: SimulationEvent = { kind: 'field-changed', field: 'resume', at, oldValue: 'old', newValue: '' };
  assert.deepEqual(validateAutomation(processFor(trigger), stages), []);
  const run = execute(trigger, matching);
  assert.equal(run.status, 'completed');
  assert.equal(run.lead.fields.owner, 'HR');
  assert.equal(execute(trigger, { ...matching, field: 'phone' }).status, 'stopped');
  assert.equal(execute(trigger, { ...matching, kind: 'field-filled' }).status, 'stopped');
});

test('selected stage trigger accepts only its source and destination stages', () => {
  const trigger: TriggerConfig = { id: 'trigger', event: 'stage-changed', fromStageId: 'new', stageId: 'interview' };
  const matching: SimulationEvent = { kind: 'stage-changed', field: 'stage', at, fromStageId: 'new', toStageId: 'interview' };
  assert.deepEqual(validateAutomation(processFor(trigger), stages), []);
  assert.equal(execute(trigger, matching).status, 'completed');
  assert.equal(execute(trigger, { ...matching, fromStageId: 'interview' }).status, 'stopped');
  assert.equal(execute(trigger, { ...matching, toStageId: 'new' }).status, 'stopped');
  const copied = cloneAutomation(processFor(trigger), new Map([['new', 'copy-new'], ['interview', 'copy-interview']]));
  assert.equal(copied.nodes[0].config.triggers![0].fromStageId, 'copy-new');
  assert.equal(copied.nodes[0].config.triggers![0].stageId, 'copy-interview');
  assert.ok(validateAutomation(processFor({ ...trigger, stageId: 'deleted' }), stages).some(issue => issue.message.includes('целевой этап события')));
});

test('selected lead-created trigger needs no field and ignores changes', () => {
  const trigger: TriggerConfig = { id: 'trigger', event: 'lead-created' };
  assert.deepEqual(validateAutomation(processFor(trigger), stages), []);
  assert.equal(execute(trigger, { kind: 'lead-created', field: '', at }).status, 'completed');
  assert.equal(execute(trigger, { kind: 'field-changed', field: 'resume', at }).status, 'stopped');
});
