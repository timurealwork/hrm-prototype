import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertInvariants } from '../../../../lib/hrm/commands.ts';
import { funnelStatus, saveFunnel } from '../../../../lib/hrm/funnels.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { addCandidateToFunnel, transferFunnelLeads } from '../../../../lib/hrm/transfer.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';

test('после выхода из черновика возврат в черновик запрещён', () => {
  for (const status of ['active', 'archived'] as const) {
    const state = createSeed();
    const funnel = state.funnels.find(item => item.id === 'demo-internships')!;
    const details = { title: funnel.title, description: '' };
    saveFunnel(state, { ...details, status }, funnel.programId, funnel.id);
    assert.equal(funnelStatus(funnel), status);
    assert.throws(() => saveFunnel(state, { ...details, status: 'draft' }, funnel.programId, funnel.id), /нельзя вернуть/);
    assert.equal(funnelStatus(funnel), status);
  }
});

test('групповой перенос проверяет всех лидов до записи и сохраняет исходные участия', () => {
  const state = createSeed();
  const first = state.leads[1301];
  const second = state.leads[1303];
  const target = state.funnels.find(item => item.id === 'office')!;
  const plan = { funnelId: target.id, leadIds: [first.id, second.id] };
  const automation = idForKey('automationRunning');
  second.values[automation] = { value: true };
  const before = structuredClone(state);
  assert.throws(() => transferFunnelLeads(state, 'mass', plan), /Работает автоматизация/);
  assert.deepEqual(state, before);
  delete second.values[automation];
  transferFunnelLeads(state, 'mass', plan);
  for (const lead of [first, second]) {
    assert.equal(lead.archived, true);
    const moved = state.leads[lead.transferredToLeadId!];
    assert.equal(moved.funnelId, target.id);
    assert.equal(moved.stageId, target.startStageId);
  }
  assertInvariants(state);
});

test('перенос из архивной воронки сохраняет данные и связывает участия', () => {
  const state = createSeed();
  const source = state.funnels.find(item => item.id === 'mass')!;
  const target = state.funnels.find(item => item.id === 'office')!;
  const lead = state.leads[1301];
  lead.values.documents = { value: ['document.pdf'] };
  const before = structuredClone({ values: lead.values, candidate: state.candidates[lead.candidateId], events: state.events, comments: state.comments });
  saveFunnel(state, { title: source.title, description: '', status: 'archived' }, source.programId, source.id);
  const options = { confirmed: true, stageId: target.startStageId, expectedSourceLeadId: lead.id, expectedSourceStageId: lead.stageId };
  const newId = addCandidateToFunnel(state, lead.candidateId, target.id, options);
  assert.equal(state.leads[newId].candidateId, lead.candidateId);
  assert.equal(state.leads[newId].stageId, target.startStageId);
  assert.equal(lead.transferredToLeadId, newId);
  assert.equal(lead.closureReason, 'transferred');
  assert.equal(lead.active, false);
  assert.deepEqual(lead.values, before.values);
  assert.deepEqual(lead.snapshot?.candidateValues, before.candidate.values);
  assert.deepEqual(state.candidates[lead.candidateId], before.candidate);
  assert.deepEqual(state.events.slice(2), before.events);
  assert.deepEqual(state.comments, before.comments);
  assert.throws(() => addCandidateToFunnel(state, lead.candidateId, target.id, options), /участие изменилось/);
  assertInvariants(state);
});
