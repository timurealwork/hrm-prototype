import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { duplicateFunnel } from '../../../../lib/hrm/funnels.ts';
import { editorDraft, editorFingerprint, finalStageId, graphErrors, insertStageIntoTransition, unreachableStages, saveEditor, startStageId, syncStages, toggleStageRole } from '../../../../lib/hrm/funnel-editor.ts';

test('вставка этапа разделяет только выбранную связь и сохраняет направление и подпись', () => {
  const draft = editorDraft(createSeed().funnels[0]);
  const source = draft.graph.nodes[1];
  const target = draft.graph.nodes[0];
  const original = { id: 'back', source: source.id, target: target.id, title: 'Возврат' };
  const opposite = { id: 'forward', source: target.id, target: source.id, title: 'Далее' };
  draft.graph.edges = [opposite, original];
  const stage = { id: 'inserted', order: 0, title: 'Новый этап' };
  const next = insertStageIntoTransition(draft, original.id, stage, 'second', { x: 4, y: 3 })!;
  assert.deepEqual(next.stages.slice(0, 3).map(item => item.id), [target.stageId, stage.id, source.stageId]);
  assert.deepEqual(next.graph.nodes[1], { id: stage.id, stageId: stage.id, kind: 'stage', x: 4, y: 3 });
  assert.deepEqual(next.graph.edges, [opposite, { ...original, target: stage.id },
    { id: 'second', source: stage.id, target: target.id, title: '' }]);
  assert.deepEqual(graphErrors(next.graph), []);
  assert.deepEqual(draft.graph.edges, [opposite, original]);
});

test('старые воронки получают последовательный граф, перестановка и переименование сохраняют связи и координаты', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  delete funnel.graph;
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
  assert.ok(unreachableStages(draft).length);
});

test('ветка может завершаться на обычном этапе без связи с финалом', () => {
  const draft = editorDraft(createSeed().funnels[0]);
  const [start, refusal, next] = draft.graph.nodes;
  draft.graph.edges = [
    ...draft.graph.edges.filter(edge => edge.source !== refusal.id),
    { id: 'main-branch', source: start.id, target: next.id, title: '' },
  ];
  assert.notEqual(finalStageId(draft), refusal.stageId);
  assert.deepEqual(graphErrors(draft.graph), []);
  assert.deepEqual(unreachableStages(draft), []);
});

test('архивный этап доступен через статус и не требует связей на графе', () => {
  const draft = editorDraft(createSeed().funnels[0]);
  const stage = { id: 'new-archive', title: 'Новый этап', order: draft.stages.length, archiveStage: true };
  const withArchive = syncStages(draft, [...draft.stages, stage]);
  assert.deepEqual(unreachableStages(withArchive), []);

  stage.archiveStage = false;
  const withoutArchive = syncStages(withArchive, [...draft.stages, stage]);
  assert.ok(unreachableStages(withoutArchive).some(item => item.nodeId === stage.id && item.title === stage.title));
});

test('удаление последнего этапа сохраняет лидов и поля до создания нового этапа', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const draft = editorDraft(funnel);
  const first = draft.stages[0];
  const others = draft.stages.slice(1);
  const single = syncStages(draft, [first]);
  single.redirects = Object.fromEntries(others.map(stage => [stage.id, first.id]));
  funnel.bindings.push({ fieldId: 'example', fromStageId: first.id, required: true, enabled: true });
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === funnel.id);
  assert.ok(leads.length);
  saveEditor(state, funnel.id, single, editorFingerprint(funnel));

  const empty = syncStages(editorDraft(funnel), []);
  empty.redirects[first.id] = '';
  saveEditor(state, funnel.id, empty, editorFingerprint(funnel));
  assert.deepEqual(funnel.stages, []);
  assert.deepEqual(funnel.graph?.nodes, []);
  assert.equal(funnel.startStageId, '');
  assert.equal(funnel.bindings.at(-1)?.fromStageId, '');
  assert.ok(leads.every(lead => lead.stageId === ''));

  const reloaded = editorDraft(JSON.parse(JSON.stringify(funnel)));
  const newStage = { id: 'replacement', title: 'Замена', order: 0 };
  saveEditor(state, funnel.id, syncStages(reloaded, [newStage]), editorFingerprint(funnel));
  assert.equal(funnel.startStageId, newStage.id);
  assert.equal(funnel.bindings.at(-1)?.fromStageId, newStage.id);
  assert.ok(leads.every(lead => lead.stageId === newStage.id));
});

test('назначенные старт и финал сохраняются при перестановке, перезагрузке и дублировании', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const draft = editorDraft(funnel);
  const [first, second] = draft.stages;
  draft.startStageId = first.id;
  draft.finalStageId = second.id;
  saveEditor(state, funnel.id, draft, editorFingerprint(funnel));

  const reopened = editorDraft(JSON.parse(JSON.stringify(funnel)));
  const reordered = syncStages(reopened, [...reopened.stages].reverse());
  assert.equal(startStageId(reordered), first.id);
  assert.equal(finalStageId(reordered), second.id);
  assert.deepEqual(reordered.graph, draft.graph);
  saveEditor(state, funnel.id, reordered, editorFingerprint(funnel));

  duplicateFunnel(state, funnel.id);
  const copy = state.funnels.at(-1)!;
  assert.equal(copy.startStageId, copy.stages.find(stage => stage.title === first.title)?.id);
  assert.equal(copy.finalStageId, copy.stages.find(stage => stage.title === second.title)?.id);
});

test('архивирование снимает роли этапа и сохранение отклоняет второй архив', () => {
  const state = createSeed();
  const funnel = state.funnels[0];
  const draft = editorDraft(funnel);
  const [first, second] = draft.stages;
  draft.startStageId = first.id;
  draft.finalStageId = second.id;
  const archived = toggleStageRole(draft, first.id, 'archive');
  assert.equal(startStageId(archived), draft.stages[2].id);
  assert.equal(finalStageId(archived), second.id);
  const otherArchive = toggleStageRole(archived, second.id, 'archive');
  assert.deepEqual(otherArchive.stages.filter(stage => stage.archiveStage).map(stage => stage.id), [second.id]);
  assert.equal(startStageId(otherArchive), first.id);
  assert.equal(finalStageId(otherArchive), draft.stages.at(-1)!.id);
  const restored = toggleStageRole(otherArchive, second.id, 'start');
  assert.equal(startStageId(restored), second.id);
  assert.ok(restored.stages.every(stage => !stage.archiveStage));
  assert.deepEqual(restored.graph, draft.graph);
  const invalid = syncStages(archived, archived.stages.map(stage => stage.id === second.id ? { ...stage, archiveStage: true } : stage));
  assert.throws(() => saveEditor(state, funnel.id, invalid, editorFingerprint(funnel)), /только один архивный этап/);
  assert.throws(() => saveEditor(state, funnel.id, { ...draft, finalStageId: first.id }, editorFingerprint(funnel)), /только одна роль/);
});

test('единственный этап переключается между всеми ролями, в том числе после сохранения', () => {
  const state = createSeed();
  const funnel = state.funnels.find(funnel => funnel.id === 'demo-internships')!;
  const id = funnel.stages[0].id;
  const draft = editorDraft(funnel);
  assert.equal(startStageId(draft), id);
  assert.equal(finalStageId(draft), undefined);

  const final = toggleStageRole(draft, id, 'final');
  saveEditor(state, funnel.id, final, editorFingerprint(funnel));
  const reopened = editorDraft(funnel);
  assert.equal(startStageId(reopened), undefined);
  assert.equal(finalStageId(reopened), id);
  const archive = toggleStageRole(reopened, id, 'archive');
  assert.equal(archive.stages[0].archiveStage, true);
  assert.equal(startStageId(archive), undefined);
  assert.equal(finalStageId(archive), undefined);
  const start = toggleStageRole(archive, id, 'start');
  assert.equal(startStageId(start), id);
  assert.equal(finalStageId(start), undefined);
  assert.equal(start.stages[0].archiveStage, undefined);
  for (const [active, role] of [[start, 'start'], [reopened, 'final'], [archive, 'archive']] as const) {
    const cleared = toggleStageRole(active, id, role);
    saveEditor(state, funnel.id, cleared, editorFingerprint(funnel));
    const restored = editorDraft(JSON.parse(JSON.stringify(funnel)));
    assert.equal(startStageId(restored), undefined);
    assert.equal(finalStageId(restored), undefined);
    assert.equal(restored.stages[0].archiveStage, undefined);
  }
  duplicateFunnel(state, funnel.id);
  const copy = editorDraft(state.funnels.at(-1)!);
  assert.equal(startStageId(copy), undefined);
  assert.equal(finalStageId(copy), undefined);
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
