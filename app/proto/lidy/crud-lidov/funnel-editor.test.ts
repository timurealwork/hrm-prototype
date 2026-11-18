import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { duplicateFunnel } from '../../../../lib/hrm/funnels.ts';
import { editorDraft, editorFingerprint, graphErrors, graphWarnings, saveEditor, syncStages } from '../../../../lib/hrm/funnel-editor.ts';

test('старые воронки получают последовательный граф, перестановка и переименование сохраняют связи и координаты', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const draft = editorDraft(funnel);
  assert.equal(draft.graph.edges.length, draft.stages.length - 1);
  draft.graph.nodes[0].x = -42;
  draft.graph.edges.push({ id: 'back', source: draft.graph.nodes.at(-1)!.id, target: draft.graph.nodes[0].id, title: 'Возврат' });
  const reordered = syncStages(draft, [...draft.stages].reverse().map(stage => ({ ...stage, title: stage.title + '!' })));
  assert.deepEqual(reordered.graph, draft.graph);
  saveEditor(state, funnel.id, reordered, editorFingerprint(funnel));
  assert.equal(funnel.startStageId, reordered.stages[0].id);
  assert.deepEqual(funnel.stages.map(stage => stage.order), funnel.stages.map((_, index) => index));
  assert.deepEqual(editorDraft(funnel).graph, draft.graph);
});

test('сохранение и повторная загрузка сохраняют граф и не затрагивают другую воронку', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const other = structuredClone(state.funnels[1]);
  const draft = editorDraft(funnel);
  draft.graph.viewport = { x: -100, y: 20, zoom: 0.5 };
  draft.stages[0].color = 'brand';
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));
  assert.deepEqual(state.funnels[1], other);
  assert.deepEqual(editorDraft(JSON.parse(JSON.stringify(funnel))).graph, draft.graph);
  assert.equal(funnel.stages[0].color, 'brand');
});

test('удаление переносит всех связанных лидов и привязки, удаляет только затронутые связи', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => Object.values(state.leads).some(lead => lead.funnelId === item.id) && item.stages.length > 1)!;
  const draft = editorDraft(funnel);
  const removed = draft.stages[0].id;
  const target = draft.stages[1].id;
  const ids = Object.values(state.leads).filter(lead => lead.funnelId === funnel.id && lead.stageId === removed).map(lead => lead.id);
  assert.ok(ids.length);
  funnel.bindings.push({ fieldId: 'example', fromStageId: removed, required: false, enabled: true });
  const next = syncStages(draft, draft.stages.slice(1));
  next.redirects[removed] = target;
  saveEditor(state, funnel.id, next, editorFingerprint(funnel));
  for (const id of ids) assert.equal(state.leads[id].stageId, target);
  assert.equal(funnel.bindings.at(-1)!.fromStageId, target);
  assert.ok(!funnel.graph!.nodes.some(node => node.stageId === removed));
  assert.deepEqual(funnel.graph!.edges, draft.graph.edges.filter(edge => edge.source !== removed && edge.target !== removed));
});

test('проверка связей допускает ветвления и слияния, обнаруживает незавершённые и некорректные связи', () => {
  const draft = editorDraft(createSeed().funnels[0]);
  const [a, b, c] = draft.graph.nodes;
  assert.ok(c);
  draft.graph.edges = [
    { id: 'ab', source: a.id, target: b.id, title: '' },
    { id: 'ac', source: a.id, target: c.id, title: '' },
    { id: 'bc', source: b.id, target: c.id, title: '' },
  ];
  assert.deepEqual(graphErrors(draft.graph), []);
  draft.graph.edges.push({ id: 'bad', source: a.id, target: '', title: '' });
  assert.ok(graphErrors(draft.graph).length);
  draft.graph.edges = [{ id: 'self', source: a.id, target: a.id, title: '' }];
  assert.ok(graphErrors(draft.graph).length);
  assert.ok(graphWarnings(draft).length);
});

test('архивный этап доступен через статус и не требует связей на графе', () => {
  const draft = editorDraft(createSeed().funnels[0]);
  const stage = { id: 'new-archive', title: 'Новый этап', order: draft.stages.length, archiveStage: true };
  const withArchive = syncStages(draft, [...draft.stages, stage]);
  assert.deepEqual(graphWarnings(withArchive), []);

  stage.archiveStage = false;
  const withoutArchive = syncStages(withArchive, [...draft.stages, stage]);
  assert.ok(graphWarnings(withoutArchive).includes('Недостижим от старта: Новый этап'));
});

test('дублирование воронки создаёт независимый граф с новыми ссылками на этапы', () => {
  const state = createSeed();
  const source = state.funnels[0];
  source.graph = editorDraft(source).graph;
  duplicateFunnel(state, source.id);
  const copy = state.funnels.at(-1)!;
  assert.ok(copy.graph);
  assert.deepEqual(graphErrors(copy.graph), []);
  assert.ok(copy.graph.nodes.every(node => copy.stages.some(stage => stage.id === node.stageId)));
  assert.ok(copy.graph.nodes.every(node => !source.graph!.nodes.some(original => original.id === node.id)));
});

test('конкурентное изменение и удаление без получателя не меняют состояние', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const expected = editorFingerprint(funnel);
  const draft = editorDraft(funnel);
  funnel.stages[0].title += ' изменён';
  const before = structuredClone(state);
  assert.throws(() => saveEditor(state, funnel.id, draft, expected), /другом окне/);
  assert.deepEqual(state, before);
  const next = syncStages(draft, draft.stages.slice(1));
  funnel.bindings.push({ fieldId: 'example', fromStageId: draft.stages[0].id, required: true, enabled: true });
  const beforeDelete = structuredClone(state);
  assert.throws(() => saveEditor(state, funnel.id, next, editorFingerprint(funnel)), /переноса/);
  assert.deepEqual(state, beforeDelete);
});
