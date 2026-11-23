import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domainChanges, completeTask, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { createNode, type Automation } from '../../../../lib/automation/model.ts';
import { startSimulation, stepSimulation } from '../../../../lib/automation/runtime.ts';
import { REVIEW_FUNNEL, SUITABLE_FIELD } from '../../../../lib/automation/candidate-review.ts';
import { archiveStatus, applyLeadAction, leadStatusOptions } from '../../../../components/design-lab/lead-model.ts';
import { editorDraft, editorFingerprint, saveEditor } from '../../../../lib/hrm/funnel-editor.ts';
import { duplicateFunnel, saveFunnel } from '../../../../lib/hrm/funnels.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { setField } from '../../../../lib/hrm/commands.ts';
import { migrateLegacy, STORAGE_KEY } from '../../../../lib/hrm/migrate.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { outgoingStages } from '../../../../lib/hrm/stage-transitions.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import type { HrmState } from '../../../../lib/hrm/model.ts';

const changeStage = (state: HrmState, stageId: string, ids = [1301]) =>
  applyLeadAction(state, { kind: 'stage', ids, value: stageId, comment: '' });
const reload = (state: HrmState) => migrateLegacy(key => key === STORAGE_KEY ? JSON.stringify(state) : null);

test('направленные стрелки разрешают ветвление, обратный ход и прямой пропуск этапа', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === 'mass')!;
  const [start, contact, interview, offer] = funnel.stages;
  assert.deepEqual(outgoingStages(funnel, contact.id).map(stage => stage.id), [start.id, interview.id, offer.id]);

  const initial = structuredClone(state);
  assert.match(changeStage(state, offer.id).failures[0], /нет прямого перехода/);
  assert.deepEqual(state, initial);
  assert.deepEqual(changeStage(state, contact.id).done, [1301]);
  assert.deepEqual(changeStage(state, start.id).done, [1301]);
  changeStage(state, contact.id);

  state.candidates[1301].values[idForKey('phone')].value = '';
  const before = structuredClone(state);
  assert.deepEqual(changeStage(state, offer.id).done, [1301]);
  const transitions = domainChanges(before, state).filter(({ event }) => event.kind === 'stage-changed');
  assert.deepEqual(transitions.map(({ event }) => [event.fromStageId, event.toStageId]), [[contact.id, offer.id]]);
  assert.equal(state.events.length, before.events.length + 1);
  const after = structuredClone(state);
  changeStage(state, offer.id);
  assert.deepEqual(domainChanges(after, state), []);
  assert.equal(state.events.length, after.events.length);
});

test('массовая смена статуса использует направления всех лидов и сообщает об отказе по отдельной строке', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === 'mass')!;
  changeStage(state, 'mass:1', [1303]);
  assert.deepEqual(leadStatusOptions(state, funnel, [1301, 1303]).map(option => option.value),
    ['mass:0', 'mass:1', 'mass:2', 'mass:3', archiveStatus]);
  const result = changeStage(state, 'mass:3', [1301, 1303]);
  assert.deepEqual(result.done, [1303]);
  assert.equal(result.failures.length, 1);
  assert.match(result.failures[0], /нет прямого перехода/);
  assert.equal(state.leads[1301].stageId, 'mass:0');
});

test('направления меняются после сохранения, переживают переименование, удаление и копирование', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === 'mass')!;
  const draft = editorDraft(funnel);
  draft.stages[3].title = 'Предложение';
  draft.graph.edges.push({ id: 'direct', source: draft.graph.nodes[0].id, target: draft.graph.nodes[3].id, title: 'Сокращённый маршрут' });
  assert.match(changeStage(state, 'mass:3').failures[0], /нет прямого перехода/);
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));
  duplicateFunnel(state, funnel.id);
  const copy = state.funnels.at(-1)!;
  assert.deepEqual(outgoingStages(copy, copy.stages[0].id).map(stage => stage.title), ['Первый контакт', 'Предложение']);
  assert.deepEqual(changeStage(state, 'mass:3').done, [1301]);

  draft.graph.edges = draft.graph.edges.filter(edge => edge.id !== 'direct');
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));
  assert.match(changeStage(reload(state), 'mass:3', [1303]).failures[0], /нет прямого перехода/);
  assert.equal(state.leads[1301].stageId, 'mass:3');
  applyLeadAction(state, { kind: 'archive', ids: [1301], value: 'Отказ кандидата', comment: '' });
  draft.stages[3].title = 'Подписывает договор';
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));
  assert.deepEqual(applyLeadAction(state, { kind: 'restore', ids: [1301], value: '', comment: '' }).done, [1301]);
  assert.equal(state.leads[1301].stageId, 'mass:3');
  assert.equal(state.leads[1301].active, true);
});

test('миграция строит граф для прежних воронок и сохраняет пустую пользовательскую схему', () => {
  const state = createSeed();
  const mass = state.funnels.find(item => item.id === 'mass')!;
  delete mass.graph;
  const office = state.funnels.find(item => item.id === 'office')!;
  office.graph!.edges = [];
  const custom = saveFunnel(state, { title: 'Пользовательская воронка', description: '' }, mass.programId);
  assert.equal(custom.graph?.nodes[0].stageId, custom.startStageId);
  delete custom.graph;
  custom.stages.push({ id: 'custom:2', title: 'Финальный этап', order: 1 });

  const migrated = reload(state);
  assert.deepEqual(migrated.funnels.find(item => item.id === office.id)!.graph, office.graph);
  assert.deepEqual(migrated.leads, JSON.parse(JSON.stringify(state.leads)));
  const migratedMass = migrated.funnels.find(item => item.id === mass.id)!;
  assert.deepEqual(outgoingStages(migratedMass, 'mass:1').map(stage => stage.id), ['mass:0', 'mass:2', 'mass:3']);
  const migratedCustom = migrated.funnels.find(item => item.id === custom.id)!;
  assert.deepEqual(outgoingStages(migratedCustom, custom.startStageId).map(stage => stage.id), ['custom:2']);
  assert.deepEqual(reload(migrated).funnels.map(item => item.graph), migrated.funnels.map(item => item.graph));
});

test('выполнение и симуляция проверяют актуальную стрелку перед действием', () => {
  const state = migrateLegacy(() => null);
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  const [startStage, quality, rejected] = funnel.stages;
  assert.deepEqual(outgoingStages(funnel, startStage.id).map(stage => stage.id), [quality.id, rejected.id]);
  const before = structuredClone(state);
  const { leadId } = createCandidateLead(state, funnel.id, { name: 'Проверка связи', phone: '', telegram: '', email: 'route@example.test', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  for (const task of Object.values(state.tasks!).filter(task => task.leadId === leadId)) completeTask(state, task.id);
  reconcileAutomations(state, state);
  const draft = editorDraft(funnel);
  draft.graph.edges = draft.graph.edges.filter(edge => edge.target !== rejected.id);
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));
  const beforeDecision = structuredClone(state);
  setField(state, leadId, SUITABLE_FIELD, false);
  reconcileAutomations(beforeDecision, state);
  const workRun = Object.values(state.runs!).find(run => run.leadId === leadId)!;
  assert.equal(workRun.simulation.status, 'error');
  assert.match(workRun.simulation.log.at(-1)!.message, /нет прямого перехода/);
  assert.equal(state.leads[leadId].stageId, startStage.id);

  const start = createNode('start', { x: 0, y: 0 });
  const action = createNode('stage-transition', { x: 0, y: 100 });
  action.config.stageId = rejected.id;
  const end = createNode('end', { x: 0, y: 200 });
  const nodes = [start, action, end];
  const process: Automation = { id: 'preview-status', name: 'Проверка перехода', version: 1, nodes,
    edges: nodes.slice(1).map((node, index) => ({ id: node.id, source: nodes[index].id, target: node.id, branch: 'next', title: '' })),
    viewport: { x: 0, y: 0, zoom: 1 } };
  const latest = { ...funnel, graph: editorDraft(funnel).graph };
  const lead = { id: 'test', name: 'Тест', stageId: startStage.id, fields: {}, tasks: [], notifications: [] };
  const event = { kind: 'lead-created' as const, field: '', at: new Date().toISOString() };
  let preview = startSimulation(process, lead, event, funnel.stages.map(stage => stage.id), { stages: funnel.stages, stageGraph: before.funnels.find(item => item.id === funnel.id)!.graph });
  preview = stepSimulation(stepSimulation(preview, latest), latest);
  assert.equal(preview.status, 'error');
  assert.equal(preview.lead.stageId, startStage.id);
  assert.deepEqual(preview.effects ?? [], []);
});
