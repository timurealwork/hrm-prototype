import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAutomation, createNode, defaultOutputPorts, inputPorts, outputBranch, ports, type Automation, type AutomationNode, type BlockKind } from '../../../../lib/automation/model.ts';
import { addNodePort, canAddPort, canRemovePort, reconcilePortBranches } from '../../../../lib/automation/ports.ts';
import { connectionIssue, validateAutomation } from '../../../../lib/automation/validate.ts';
import { resumePending, startSimulation, stepSimulation, type Simulation } from '../../../../lib/automation/runtime.ts';
import { editorDraft } from '../../../../lib/automation/editor-draft.ts';

const event = { kind: 'lead-created' as const, field: '', at: '2026-11-13T10:00:00Z' };
const lead = { id: 'test', name: 'Тест', stageId: 'new', fields: { phone: '+79990000000' }, tasks: [], notifications: [] };
function drain(run: Simulation): Simulation {
  for (let i = 0; i < 100 && run.status === 'running'; i++) run = stepSimulation(run);
  return run;
}
function graph(node: AutomationNode): Automation {
  const process = createAutomation();
  const start = createNode('start', { x: 0, y: 0 });
  const ends = ports(node).map(() => createNode('end', { x: 600, y: 0 }));
  return { ...process, nodes: [start, node, ...ends], edges: [
    { id: 'entry', source: start.id, target: node.id, branch: 'next', title: '' },
    ...ports(node).map((port, index) => ({ id: port.id, source: node.id, target: ends[index].id, branch: port.id, title: '' })),
  ] };
}

test('порты обычной ноды: добавление без лимита сохраняет ID и прежние связи', () => {
  let node = createNode('wait', { x: 0, y: 0 });
  for (let index = 0; index < 100; index++) node = addNodePort(addNodePort(node, 'input'), 'output');
  assert.equal(inputPorts(node).length, 101);
  assert.equal(ports(node).length, 101);
  assert.equal(new Set(inputPorts(node).map(port => port.id)).size, 101);
  assert.equal(new Set(ports(node).map(port => port.id)).size, 101);
  assert.equal(inputPorts(node)[0].id, 'input');
  assert.equal(ports(node)[0].id, 'next');
  assert.equal(inputPorts(node).at(-1)!.title, 'Вход 101');
  assert.equal(ports(node).at(-1)!.title, 'Выход 101');
  const process = graph(node);
  assert.deepEqual(validateAutomation(process, ['new']), []);
  assert.equal(connectionIssue(process, process.nodes[0].id, node.id, 'next', 'entry', inputPorts(node).at(-1)!.id), '');
});

test('два выхода обычной ноды выполняются после возобновления ожидания', () => {
  const node = addNodePort(createNode('wait', { x: 0, y: 0 }), 'output');
  const process = JSON.parse(JSON.stringify(graph(node))) as Automation;
  assert.deepEqual(validateAutomation(process, ['new']), []);
  const waiting = drain(startSimulation(process, lead, event, ['new']));
  assert.equal(waiting.status, 'waiting');
  const complete = drain(resumePending(waiting, waiting.pending[0].id, 'continue'));
  assert.equal(complete.status, 'completed');
  assert.deepEqual(new Set(complete.traversedEdges), new Set(['entry', ...ports(node).map(port => port.id)]));
});

for (const phone of ['', '+79990000000']) test(`дополнительный E3 условия следует выбранному результату: ${phone ? 'Да' : 'Нет'}`, () => {
  const node = addNodePort(createNode('condition', { x: 0, y: 0 }), 'output');
  const extra = ports(node).at(-1)!;
  assert.equal(outputBranch(node, extra.id), 'true');
  const process = graph(node);
  assert.deepEqual(validateAutomation(process, ['new']), []);
  const complete = drain(startSimulation(process, { ...lead, fields: { phone } }, event, ['new']));
  assert.equal(complete.status, 'completed');
  assert.deepEqual(new Set(complete.traversedEdges), new Set(phone ? ['entry', 'true', extra.id] : ['entry', 'false']));
});

test('E3 согласования сохраняет результат после JSON и возобновления', () => {
  let node = createNode('approval', { x: 0, y: 0 });
  node.config = { owner: 'HR', message: 'Проверьте документы' };
  node = addNodePort(node, 'output');
  const extra = ports(node).at(-1)!;
  extra.branch = 'rejected';
  const process = JSON.parse(JSON.stringify(graph(node))) as Automation;
  const waiting = drain(startSimulation(process, lead, event, ['new']));
  assert.equal(waiting.status, 'waiting');
  const complete = drain(resumePending(waiting, waiting.pending[0].id, 'rejected'));
  assert.equal(complete.status, 'completed');
  assert.deepEqual(new Set(complete.traversedEdges), new Set(['entry', 'rejected', extra.id]));
});

test('дополнительные выходы группы и варианта выполняют свой результат', () => {
  for (const kind of ['lead', 'switch'] as const) {
    let node = createNode(kind, { x: 0, y: 0 });
    if (kind === 'switch') node.config = { field: 'phone', cases: [{ id: 'match', title: 'Совпадение', value: lead.fields.phone }] };
    node = addNodePort(node, 'output');
    const extra = ports(node).at(-1)!;
    const process = graph(node);
    assert.deepEqual(validateAutomation(process, ['new']), []);
    const complete = drain(startSimulation(process, lead, event, ['new']));
    assert.equal(complete.status, 'completed');
    assert.ok(complete.traversedEdges.includes(extra.id));
    assert.ok(complete.traversedEdges.includes(defaultOutputPorts(node)[0].id));
  }
});

test('удаление результата удаляет его дополнительные порты и только их переходы', () => {
  let node = createNode('switch', { x: 0, y: 0 });
  node.config.cases = [{ id: 'case', value: 'x', title: 'Вариант' }];
  node = addNodePort(node, 'output');
  const process = graph(node);
  const extra = ports(node).at(-1)!;
  const result = reconcilePortBranches({ ...node, config: { ...node.config, cases: [] } }, process.edges);
  assert.ok(!ports(result.node).some(port => port.id === extra.id || port.id === 'case'));
  assert.deepEqual(result.edges.map(edge => edge.id), ['entry', 'default']);
});

test('минимальные порты защищены; у начала нет входов, у завершения — выходов', () => {
  for (const kind of ['start', 'lead-created', 'field-changed', 'stage-changed'] as BlockKind[]) {
    const node = createNode(kind, { x: 0, y: 0 });
    assert.equal(canAddPort(node, 'input'), false);
    assert.equal(addNodePort(node, 'input'), node);
  }
  const end = createNode('end', { x: 0, y: 0 });
  assert.equal(addNodePort(end, 'output'), end);
  const node = createNode('condition', { x: 0, y: 0 });
  assert.equal(canRemovePort(node, 'input', 'input'), false);
  assert.equal(canRemovePort(addNodePort(node, 'output'), 'output', 'true'), false);
});

test('редактор сохраняет собственные порты задачи при повторном открытии', () => {
  const node = addNodePort(addNodePort(createNode('task', { x: 0, y: 0 }), 'input'), 'output');
  const process = graph(node);
  const copy = editorDraft(JSON.parse(JSON.stringify(process)));
  assert.equal(copy.nodes.find(item => item.id === node.id)!.kind, 'task');
  assert.deepEqual(copy.nodes.find(item => item.id === node.id)!.outputs, node.outputs);
  assert.deepEqual(copy.edges, process.edges);
});
