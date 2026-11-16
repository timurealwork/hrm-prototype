import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockCatalog, createAutomation, createNode, nodeLibrary, type ProcessField } from '../../../../lib/automation/model.ts';
import {
  filterLibraryCategories,
  matchesLibraryTitle,
  normalizeLibraryQuery,
} from '../../../../lib/automation/library-search.ts';
import {
  advanceFocusFitPlan,
  applyDeleteIntent,
  clearActionKindSelection,
  clearSetFieldSelection,
  deleteIntentFromIds,
  deleteIntentFromSelection,
  describeDeleteIntent,
  fitViewFrameFromMeasurements,
  formatLiveRunHeading,
  resolveFocusNodeId,
  resolveSceneMetadata,
  resolveSceneSelection,
  sideInsetFromOverlay,
  visibleOverlayRect,
  type ViewportRect,
} from '../../../../lib/automation/workspace-ui.ts';
import type { StageDefinition } from '../../../../lib/hrm/model.ts';

function rect(left: number, top: number, width: number, height: number): ViewportRect {
  return { left, top, right: left + width, bottom: top + height, width, height };
}

test('library home keeps primary lead block for add/drag plus section navigators', () => {
  assert.equal(normalizeLibraryQuery('  Ёлка  '), 'елка');
  assert.equal(matchesLibraryTitle('Ожидание', '  ожид '), true);
  assert.equal(matchesLibraryTitle('Условие', 'ёжик'), false);

  const browse = filterLibraryCategories(nodeLibrary, '   ', null);
  assert.equal(browse.mode, 'browse');
  assert.deepEqual(browse.primaryKinds, ['lead']);
  assert.equal(blockCatalog[browse.primaryKinds[0]].title, 'Универсальный нод');
  assert.ok(browse.categories.every((category) => !category.kinds.includes('lead')));
  assert.ok(browse.categories.some((category) => category.title === 'Триггеры'));
  assert.ok(browse.categories.length > 0);

  const listed = filterLibraryCategories(nodeLibrary, 'ожидан', null);
  assert.equal(listed.mode, 'list');
  assert.deepEqual(listed.primaryKinds, []);
  assert.ok(listed.categories.length > 0);
  assert.ok(listed.categories.every((category) => category.kinds.length > 0));
  assert.ok(listed.categories.some((category) => category.kinds.some((kind) => kind.includes('wait'))));

  const byLeadTitle = filterLibraryCategories(nodeLibrary, 'универсальный нод', null);
  assert.equal(byLeadTitle.mode, 'list');
  assert.ok(byLeadTitle.categories.some((category) => category.kinds.includes('lead')));

  const empty = filterLibraryCategories(nodeLibrary, 'zzzz-нет-такого-блока', null);
  assert.equal(empty.mode, 'list');
  assert.deepEqual(empty.categories, []);
});

test('scene focus resolves against the displayed process, not a missing draft-only id', () => {
  const draft = createAutomation();
  const liveOnly = createNode('wait', { x: 10, y: 20 });
  liveOnly.id = 'live-node';
  const published = { ...createAutomation(), nodes: [liveOnly], edges: [] };

  assert.equal(resolveFocusNodeId(published, 'live-node'), 'live-node');
  assert.equal(resolveFocusNodeId(published, 'draft-only'), null);
  assert.equal(resolveFocusNodeId(draft, 'live-node'), null);

  const selected = resolveSceneSelection(published, { kind: 'node', id: 'live-node' });
  assert.equal(selected.node?.id, 'live-node');
  assert.equal(resolveSceneSelection(published, { kind: 'node', id: 'missing' }).node, undefined);
});

test('delete intent confirms once and cleans attached edges without mutating prematurely', () => {
  const source = createNode('start', { x: 0, y: 0 });
  const target = createNode('end', { x: 200, y: 0 });
  const process = {
    ...createAutomation(),
    nodes: [source, target],
    edges: [{ id: 'e1', source: source.id, target: target.id, branch: 'next', title: 'Связь' }],
  };

  const fromSelection = deleteIntentFromSelection(process, { kind: 'node', id: source.id });
  assert.deepEqual(fromSelection, { nodeIds: [source.id], edgeIds: [] });
  assert.equal(describeDeleteIntent(process, fromSelection!).title, 'Удалить ноду?');

  const fromKeyboard = deleteIntentFromIds([source.id], ['e1']);
  const next = applyDeleteIntent(process, fromKeyboard);
  assert.equal(next.nodes.length, 1);
  assert.equal(next.nodes[0].id, target.id);
  assert.equal(next.edges.length, 0);
  assert.equal(process.edges.length, 1);
});

test('fit frame uses measured overlays: free / one / both / hidden-left / narrow overlay', () => {
  // 1920×900 canvas, no panels → base fractional padding, ready
  const free = fitViewFrameFromMeasurements({ canvas: rect(0, 0, 1920, 900) });
  assert.equal(free.ready, true);
  assert.equal(free.padding.left, 0.2);
  assert.equal(free.padding.right, 0.2);
  assert.equal(free.usableWidth, 1920);

  // 1280 canvas with left library + right inspector overlapping measured boxes
  const both = fitViewFrameFromMeasurements({
    canvas: rect(0, 0, 1280, 800),
    leftPanel: rect(12, 12, 400, 776),
    rightPanel: rect(868, 12, 400, 776),
  });
  assert.equal(both.ready, true);
  assert.equal(both.padding.left, '412px');
  assert.equal(both.padding.right, '412px');
  assert.equal(both.usableWidth, 1280 - 412 - 412);
  assert.ok(both.usableWidth > 0);

  // 1440 / 1920: only right panel visible
  for (const width of [1440, 1920]) {
    const rightOnly = fitViewFrameFromMeasurements({
      canvas: rect(0, 0, width, 900),
      leftPanel: null,
      rightPanel: rect(width - 412, 16, 400, 860),
    });
    assert.equal(rightOnly.ready, true);
    assert.equal(rightOnly.padding.left, 0.2);
    assert.equal(rightOnly.padding.right, '412px');
  }

  // 1024 with CSS-hidden left (null) while right is open — must not invent left inset
  const hiddenLeft = fitViewFrameFromMeasurements({
    canvas: rect(0, 0, 1024, 800),
    leftPanel: null,
    rightPanel: rect(612, 12, 400, 776),
  });
  assert.equal(hiddenLeft.ready, true);
  assert.equal(hiddenLeft.padding.left, 0.2);
  assert.equal(hiddenLeft.padding.right, '412px');
  assert.equal(visibleOverlayRect(rect(0, 0, 1024, 800), rect(0, 0, 0, 0)), null);

  // narrow 700 / 390: inspector nearly fills canvas → defer, never negative usable width
  for (const width of [700, 390]) {
    const overlay = fitViewFrameFromMeasurements({
      canvas: rect(0, 0, width, 640),
      leftPanel: null,
      rightPanel: rect(8, 8, width - 16, 624),
    });
    assert.equal(overlay.ready, false);
    if (!overlay.ready) assert.equal(overlay.reason, 'insufficient-area');
    assert.ok(overlay.usableWidth >= 0);
    assert.equal(overlay.padding.left, 0.2);
    assert.equal(overlay.padding.right, 0.2);
  }

  assert.equal(sideInsetFromOverlay(rect(0, 0, 1000, 500), null, 'left'), 0);
  assert.equal(formatLiveRunHeading('Выполняется', 7, 3), 'Выполняется · Лид №3 · Участие 7');
  assert.equal(formatLiveRunHeading('Выполняется', 7, 7), 'Выполняется · Участие 7');
});

test('live scene metadata prefers run context snapshots over current catalog', () => {
  const currentFields: ProcessField[] = [
    { value: 'phone', label: 'Телефон сейчас', type: 'text' },
  ];
  const currentStages: StageDefinition[] = [
    { id: 'new', title: 'Новый сейчас', order: 1 },
  ];
  const liveFields: ProcessField[] = [
    { value: 'phone', label: 'Телефон на момент запуска', type: 'text' },
  ];
  const liveStages: StageDefinition[] = [
    { id: 'new', title: 'Новый на момент запуска', order: 1 },
  ];

  const withLive = resolveSceneMetadata({
    liveContext: { fields: liveFields, stages: liveStages },
    example: null,
    currentFields,
    currentStages,
  });
  assert.equal(withLive.fields[0].label, 'Телефон на момент запуска');
  assert.equal(withLive.stages[0].title, 'Новый на момент запуска');

  const draftOnly = resolveSceneMetadata({
    liveContext: null,
    example: null,
    currentFields,
    currentStages,
  });
  assert.equal(draftOnly.fields[0].label, 'Телефон сейчас');
  assert.equal(draftOnly.stages[0].title, 'Новый сейчас');
});

test('set-field / action switch helpers clear obsolete typedValue and related editor values', () => {
  assert.deepEqual(clearSetFieldSelection('age'), {
    field: 'age',
    value: '',
    typedValue: undefined,
  });
  const switched = clearActionKindSelection('assign-owner');
  assert.equal(switched.action, 'assign-owner');
  assert.equal(switched.field, undefined);
  assert.equal(switched.typedValue, undefined);
  assert.equal(switched.value, undefined);
  assert.equal(switched.message, undefined);
  assert.equal(switched.stageId, undefined);
});

test('focus fit plan: A then B stays B; resize does not replay consumed; deferred keeps latest', () => {
  let plan = { deferred: null as null | { id: string; nonce: number }, consumedNonce: null as number | null };

  // Add A while area ready → fit A once
  let step = advanceFocusFitPlan(plan, { id: 'A', nonce: 1 }, true);
  assert.equal(step.fitId, 'A');
  plan = step.next;
  assert.equal(plan.consumedNonce, 1);

  // Sidebar resize with same A request → no replay
  step = advanceFocusFitPlan(plan, { id: 'A', nonce: 1 }, true);
  assert.equal(step.fitId, null);
  plan = step.next;

  // Click B → fit B
  step = advanceFocusFitPlan(plan, { id: 'B', nonce: 2 }, true);
  assert.equal(step.fitId, 'B');
  plan = step.next;
  assert.equal(plan.consumedNonce, 2);

  // Panel resize after B → still no replay of A or B
  step = advanceFocusFitPlan(plan, { id: 'B', nonce: 2 }, true);
  assert.equal(step.fitId, null);

  // Narrow overlay: defer C, then D replaces deferred; reopen fits latest D only
  plan = { deferred: null, consumedNonce: 2 };
  step = advanceFocusFitPlan(plan, { id: 'C', nonce: 3 }, false);
  assert.equal(step.fitId, null);
  assert.equal(step.next.deferred?.id, 'C');
  plan = step.next;
  step = advanceFocusFitPlan(plan, { id: 'D', nonce: 4 }, false);
  assert.equal(step.next.deferred?.id, 'D');
  plan = step.next;
  step = advanceFocusFitPlan(plan, { id: 'D', nonce: 4 }, true);
  assert.equal(step.fitId, 'D');
  assert.equal(step.next.deferred, null);
  assert.equal(step.next.consumedNonce, 4);
});

/**
 * Mirrors canvas focus effect: bump generation, optionally cancel before "rAF",
 * then advance only with fresh measured readiness. Proves late consumption.
 */
function runFocusFitAfterMeasure(
  state: {
    plan: { deferred: null | { id: string; nonce: number }; consumedNonce: number | null };
    generation: number;
    fits: string[];
  },
  incoming: { id: string; nonce: number } | null,
  options: { cancelBeforeMeasure?: boolean; freshReady: boolean },
) {
  const token = ++state.generation;
  if (options.cancelBeforeMeasure) return;
  if (token !== state.generation) return;
  const decision = advanceFocusFitPlan(state.plan, incoming, options.freshReady);
  state.plan = decision.next;
  if (decision.fitId) state.fits.push(decision.fitId);
}

test('focus fit late consume: cancel and fresh-block keep deferred; ready later fits once; no replay', () => {
  const state: {
    plan: { deferred: { id: string; nonce: number } | null; consumedNonce: number | null };
    generation: number;
    fits: string[];
  } = {
    plan: { deferred: null, consumedNonce: null },
    generation: 0,
    fits: [],
  };

  // Effect saw ready=true, but cleanup canceled rAF before measure → must not consume
  runFocusFitAfterMeasure(state, { id: 'A', nonce: 1 }, { cancelBeforeMeasure: true, freshReady: true });
  assert.deepEqual(state.plan, { deferred: null, consumedNonce: null });
  assert.deepEqual(state.fits, []);

  // Surviving rAF measures fresh ready=false → defer, still not consumed
  runFocusFitAfterMeasure(state, { id: 'A', nonce: 1 }, { freshReady: false });
  assert.deepEqual(state.plan, { deferred: { id: 'A', nonce: 1 }, consumedNonce: null });
  assert.deepEqual(state.fits, []);

  // Newer request while blocked replaces deferred
  runFocusFitAfterMeasure(state, { id: 'B', nonce: 2 }, { freshReady: false });
  assert.deepEqual(state.plan, { deferred: { id: 'B', nonce: 2 }, consumedNonce: null });

  // Canceled superseded callback must not consume B
  const blockedPlan = { deferred: { id: 'B', nonce: 2 }, consumedNonce: null as number | null };
  runFocusFitAfterMeasure(state, { id: 'B', nonce: 2 }, { cancelBeforeMeasure: true, freshReady: true });
  assert.deepEqual(state.plan, blockedPlan);
  assert.deepEqual(state.fits, []);

  // Area ready with deferred B → fit once and consume
  runFocusFitAfterMeasure(state, { id: 'B', nonce: 2 }, { freshReady: true });
  assert.equal(state.fits.at(-1), 'B');
  assert.deepEqual(state.plan, { deferred: null, consumedNonce: 2 });

  // Same consumed request after resize → no replay
  runFocusFitAfterMeasure(state, { id: 'B', nonce: 2 }, { freshReady: true });
  assert.deepEqual(state.fits, ['B']);
  assert.deepEqual(state.plan, { deferred: null, consumedNonce: 2 });
});
