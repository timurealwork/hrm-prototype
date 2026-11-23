import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveKanbanLead, orderKanbanCards } from '../../../../components/design-lab/lead-model.ts';
import { migrateLegacy, STORAGE_KEY } from '../../../../lib/hrm/migrate.ts';
import type { HrmState } from '../../../../lib/hrm/model.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { packWorkspace } from '../../../../lib/hrm/storage.ts';
import { editorDraft, editorFingerprint, saveEditor, syncStages } from '../../../../lib/hrm/funnel-editor.ts';

const funnelId = 'mass';
const cards = (state: HrmState, stageId: string) => Object.values(state.leads)
  .filter(lead => lead.funnelId === funnelId && lead.stageId === stageId && !lead.archived);
const cardOrder = (state: HrmState, stageId: string) =>
  orderKanbanCards(cards(state, stageId), state, funnelId, stageId).map(lead => lead.id);

test('канбан сохраняет порядок между видимыми карточками без потери скрытых лидов', () => {
  const state = createSeed();
  const [stage] = state.funnels.find(funnel => funnel.id === funnelId)!.stages;
  const [first, hidden, anchor, ...rest] = cards(state, stage.id);
  const historyLength = state.events.length;

  moveKanbanLead(state, funnelId, stage.id, first.id, { leadId: anchor.id, edge: 'after' });

  assert.deepEqual(cardOrder(state, stage.id), [hidden, anchor, first, ...rest].map(lead => lead.id));
  assert.deepEqual(orderKanbanCards([first, anchor], state, funnelId, stage.id), [anchor, first]);
  assert.equal(state.events.length, historyLength);

  const snapshot = JSON.stringify(packWorkspace(state));
  const restored = migrateLegacy(key => key === STORAGE_KEY ? snapshot : null);
  assert.deepEqual(cardOrder(restored, stage.id), cardOrder(state, stage.id));
});

test('перенос в другой этап сохраняет позицию и поддерживает пустой столбец', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === funnelId)!;
  const [destination, source] = funnel.stages;
  const [lead] = cards(state, source.id);
  const original = cardOrder(state, destination.id);
  const emptyStage = { id: 'empty-stage', title: 'Пустой этап', order: funnel.stages.length };
  const draft = syncStages(editorDraft(funnel), [...funnel.stages, emptyStage]);
  draft.graph.edges.push({ id: 'to-empty', source: destination.id, target: emptyStage.id, title: '' });
  saveEditor(state, funnelId, draft, editorFingerprint(funnel));

  assert.throws(() => moveKanbanLead(state, funnelId, destination.id, lead.id, { leadId: lead.id, edge: 'before' }));
  assert.equal(lead.stageId, source.id);
  moveKanbanLead(state, funnelId, destination.id, lead.id, { leadId: original[0], edge: 'before' });
  assert.equal(lead.stageId, destination.id);
  assert.deepEqual(cardOrder(state, destination.id), [lead.id, ...original]);

  moveKanbanLead(state, funnelId, emptyStage.id, lead.id, null);
  assert.deepEqual(cardOrder(state, destination.id), original);
  assert.deepEqual(cardOrder(state, emptyStage.id), [lead.id]);
  const unchanged = structuredClone(state);
  assert.throws(() => moveKanbanLead(state, funnelId, destination.id, lead.id, null), /нет прямого перехода/);
  assert.deepEqual(state, unchanged);
});
