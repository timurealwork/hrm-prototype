import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { editorDraft, editorFingerprint, saveEditor, syncStages } from '../../../../lib/hrm/funnel-editor.ts';
import { duplicateFunnel } from '../../../../lib/hrm/funnels.ts';
import { outgoingTunnels, transferViaTunnel } from '../../../../lib/hrm/tunnels.ts';

function setup() {
  const state = createSeed();
  const source = state.funnels.find(item => item.id === 'mass')!;
  const target = state.funnels.find(item => item.id === 'office')!;
  const lead = Object.values(state.leads).find(item => item.active && item.funnelId === source.id)!;
  const draft = editorDraft(source);
  draft.graph.tunnels = [{ id: 'tunnel', sourceStageId: lead.stageId, targetFunnelId: target.id, targetStageId: target.stages[1].id }];
  return { state, source, target, lead, draft };
}

test('туннель сохраняется без передачи лидов, переносится в JSON и независимую копию воронки', () => {
  const { state, source, lead, draft } = setup();
  const leads = structuredClone(state.leads);
  saveEditor(state, source.id, draft, editorFingerprint(source));
  assert.deepEqual(state.leads, leads);
  assert.deepEqual(editorDraft(JSON.parse(JSON.stringify(source))).graph.tunnels, draft.graph.tunnels);
  duplicateFunnel(state, source.id);
  const copy = state.funnels.at(-1)!;
  assert.notEqual(copy.graph!.tunnels![0].id, 'tunnel');
  assert.equal(copy.graph!.tunnels![0].sourceStageId, copy.stages.find(stage => stage.title === source.stages.find(stage => stage.id === lead.stageId)!.title)!.id);
  assert.equal(copy.graph!.tunnels![0].targetFunnelId, draft.graph.tunnels![0].targetFunnelId);
});

test('ручная передача по туннелю сохраняет кандидата и историю, завершает исходное участие', () => {
  const { state, source, lead, target, draft } = setup();
  saveEditor(state, source.id, draft, editorFingerprint(source));
  const candidate = structuredClone(state.candidates[lead.candidateId]);
  const id = transferViaTunnel(state, source.id, 'tunnel', lead.id);
  assert.equal(state.leads[id].funnelId, target.id);
  assert.equal(state.leads[id].stageId, target.stages[1].id);
  assert.equal(lead.closureReason, 'transferred');
  assert.equal(lead.transferredToLeadId, id);
  assert.deepEqual(state.candidates[lead.candidateId], candidate);
  assert.ok(state.events.some(event => event.type === 'transferred' && event.transfer?.targetLeadId === id));
  assert.throws(() => transferViaTunnel(state, source.id, 'tunnel', lead.id));
});

test('удаление исходного этапа удаляет туннель, недоступные назначения и неоднозначные маршруты отклоняются', () => {
  const { state, source, target, draft } = setup();
  assert.deepEqual(syncStages(draft, draft.stages.filter(stage => stage.id !== draft.graph.tunnels![0].sourceStageId)).graph.tunnels, []);
  draft.graph.tunnels!.push({ ...draft.graph.tunnels![0], id: 'second' });
  assert.throws(() => saveEditor(state, source.id, draft, editorFingerprint(source)), /один исходящий/);
  draft.graph.tunnels!.pop();
  target.archived = true;
  const before = structuredClone(state);
  assert.throws(() => saveEditor(state, source.id, draft, editorFingerprint(source)), /недоступна/);
  assert.deepEqual(state, before);
});

test('схема соединяет две внешние воронки и обратный маршрут, автоматизация видит фактический источник', () => {
  const { state, source, target, lead } = setup();
  const owner = state.funnels.find(item => item.id === 'demo-hiring-automation')!;
  const draft = editorDraft(owner);
  draft.graph.tunnels = [{ id: 'external', sourceFunnelId: source.id, sourceStageId: lead.stageId, targetFunnelId: target.id, targetStageId: target.startStageId }];
  saveEditor(state, owner.id, draft, editorFingerprint(owner));
  assert.equal(outgoingTunnels(state, source.id)[0].id, 'external');
  assert.equal(outgoingTunnels(state, owner.id).length, 0);
  const transferred = transferViaTunnel(state, owner.id, 'external', lead.id);
  assert.equal(state.leads[transferred].funnelId, target.id);
  const reverse = editorDraft(owner);
  reverse.graph.tunnels!.push({ id: 'back', sourceFunnelId: target.id, sourceStageId: target.startStageId, targetFunnelId: source.id, targetStageId: source.startStageId });
  saveEditor(state, owner.id, reverse, editorFingerprint(owner));
  const restored = transferViaTunnel(state, owner.id, 'back', transferred);
  assert.equal(state.leads[restored].funnelId, source.id);
  assert.equal(outgoingTunnels(state, target.id)[0].id, 'back');
});
