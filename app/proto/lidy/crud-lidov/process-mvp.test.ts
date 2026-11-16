import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateLegacy } from '../../../../lib/hrm/migrate.ts';
import { createCandidateLead, addCandidateToFunnel } from '../../../../lib/hrm/transfer.ts';
import { setField, updateDefinition, assertInvariants } from '../../../../lib/hrm/commands.ts';
import { createCustomField, fieldDependencies, processFields, readField, validateFieldValue, present } from '../../../../lib/hrm/custom-fields.ts';
import { completeTask, domainChanges, reconcileAutomations } from '../../../../lib/automation/live.ts';
import { RESULT_FIELD, REVIEW_FUNNEL, SUITABLE_FIELD } from '../../../../lib/automation/candidate-review.ts';
import { publishAutomation } from '../../../../lib/automation/storage.ts';
import { validateAutomation, connectionIssue } from '../../../../lib/automation/validate.ts';
import { validateUpload } from '../../../../lib/hrm/files.ts';
import type { HrmState, FieldDefinition } from '../../../../lib/hrm/model.ts';
import { duplicateFunnel } from '../../../../lib/hrm/funnels.ts';
import { evaluate } from '../../../../lib/automation/runtime.ts';
import { createNode, type Automation } from '../../../../lib/automation/model.ts';

function setup() {
  const state = migrateLegacy(() => null);
  const transaction = (recipe: (next: HrmState) => void) => { const before = structuredClone(state); recipe(state); reconcileAutomations(before, state); assertInvariants(state); };
  let leadId = 0;
  transaction(next => { leadId = createCandidateLead(next, REVIEW_FUNNEL, { name: 'Тест MVP', phone: '+79991234567', telegram: '', email: '', city: '', source: '' }, true).leadId; });
  return { state, transaction, leadId };
}
test('демо опубликовано, поля зарегистрированы, создание запускает две реальные задачи и уведомление', () => {
  const { state, leadId } = setup();
  assert.equal(state.definitions[SUITABLE_FIELD].source, 'custom');
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  for (const process of funnel.automations!) assert.deepEqual(validateAutomation(process, funnel.stages.map(stage => stage.id), processFields(state, funnel.id)), []);
  assert.equal(Object.values(state.tasks!).filter(task => task.leadId === leadId).length, 2);
  assert.equal(Object.values(state.notifications!).length, 1);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
  assert.equal(Object.values(state.runs!)[0].simulation.pending.filter(item => item.kind === 'task').length, 2);
});
for (const decision of [true, false]) test(`сквозной процесс: решение ${decision}, AND, перезагрузка ожидания, этап и результат`, () => {
  const { state, transaction, leadId } = setup();
  const tasks = Object.values(state.tasks!);
  transaction(next => completeTask(next, tasks[1].id));
  assert.equal(Object.values(state.notifications!).length, 1);
  assert.equal(Object.values(state.runs!)[0].simulation.status, 'waiting');
  transaction(next => completeTask(next, tasks[0].id));
  assert.equal(Object.values(state.notifications!).length, 2);
  assert.equal(Object.values(state.runs!)[0].simulation.pending[0].kind, 'field');
  const hydrated = migrateLegacy(key => key === 'hrm:workspace:v1' ? JSON.stringify(state) : null);
  reconcileAutomations(hydrated, hydrated, false);
  assert.equal(Object.values(hydrated.tasks!).length, 2);
  assert.equal(Object.values(hydrated.notifications!).length, 2);
  const before = structuredClone(hydrated);
  setField(hydrated, leadId, SUITABLE_FIELD, decision);
  reconcileAutomations(before, hydrated);
  assert.equal(hydrated.leads[leadId].stageId, `${REVIEW_FUNNEL}:${decision ? 1 : 2}`);
  assert.equal(Object.values(hydrated.notifications!).length, 3);
  assert.equal(readField(hydrated, hydrated.leads[leadId], RESULT_FIELD), decision ? 'Одобрен' : undefined);
  assert.ok(Object.values(hydrated.runs!).every(run => run.simulation.status === 'completed'));
  const after = structuredClone(hydrated);
  setField(hydrated, leadId, SUITABLE_FIELD, decision);
  reconcileAutomations(after, hydrated);
  assert.equal(Object.values(hydrated.notifications!).length, 3);
  assert.equal(Object.values(hydrated.tasks!).length, 2);
});
test('ИЛИ продолжает один раз, поздняя задача не дублирует действия', () => {
  const state = migrateLegacy(() => null);
  const process = state.funnels.find(item => item.id === REVIEW_FUNNEL)!.automations![0];
  process.nodes.find(node => node.kind === 'parallel-join')!.config.joinMode = 'or';
  process.published = undefined; process.published = structuredClone(process);
  let before = structuredClone(state);
  const { leadId } = createCandidateLead(state, REVIEW_FUNNEL, { name: 'ИЛИ', phone: '', telegram: 'test_or_mvp', email: '', city: '', source: '' }, true);
  reconcileAutomations(before, state);
  const tasks = Object.values(state.tasks!);
  before = structuredClone(state); completeTask(state, tasks[0].id); reconcileAutomations(before, state);
  assert.equal(Object.values(state.notifications!).length, 2);
  before = structuredClone(state); completeTask(state, tasks[1].id); reconcileAutomations(before, state);
  assert.equal(Object.values(state.notifications!).length, 2);
  assert.equal(Object.values(state.runs!)[0].simulation.pending[0].kind, 'field');
  assert.equal(state.leads[leadId].stageId, `${REVIEW_FUNNEL}:0`);
});
test('поля участия изолированы, общий кандидат сохраняется при передаче, второй активный процесс запрещён', () => {
  const { state, leadId } = setup();
  setField(state, leadId, SUITABLE_FIELD, false);
  const global = createCustomField(state, REVIEW_FUNNEL, { label: 'Общее', type: 'text', scope: 'candidate', section: 'Поля' });
  setField(state, leadId, global.id, 'общее значение');
  const candidateId = state.leads[leadId].candidateId;
  const target = state.funnels.find(item => item.id !== REVIEW_FUNNEL && !item.draft && !item.archived)!;
  assert.throws(() => addCandidateToFunnel(state, candidateId, target.id), /Подтвердите/);
  const nextId = addCandidateToFunnel(state, candidateId, target.id, true);
  assert.equal(readField(state, state.leads[nextId], global.id), 'общее значение');
  assert.equal(state.leads[nextId].values[SUITABLE_FIELD], undefined);
  assert.equal(state.leads[leadId].values[SUITABLE_FIELD].value, false);
  assertInvariants(state);
});
test('типы, значения по умолчанию, три состояния, ограничения и стабильные ID', () => {
  const { state, leadId } = setup();
  const create = (patch: Partial<FieldDefinition>) => createCustomField(state, REVIEW_FUNNEL, { label: 'Поле', type: 'text', scope: 'lead', section: 'Поля', ...patch });
  const number = create({ type: 'number', defaultValue: 0, settings: { integer: true, min: 0, max: 10 } });
  assert.equal(readField(state, state.leads[leadId], number.id), 0);
  assert.equal(present(0), true); assert.equal(present(false), true); assert.equal(present(null), false); assert.equal(present([]), false);
  assert.throws(() => setField(state, leadId, number.id, 11), /Максимум/);
  assert.throws(() => setField(state, leadId, number.id, 1.5), /целое/);
  for (const [type, bad] of [['email', 'bad'], ['url', 'javascript:alert(1)'], ['date', '2026-02-30'], ['time', '25:00'], ['datetime', 'bad']]) {
    const def = create({ type: type as FieldDefinition['type'] }); assert.ok(validateFieldValue(def, bad));
  }
  const list = create({ type: 'enum', choices: [{ id: 'one', label: 'Первый' }, { id: 'two', label: 'Второй' }], multiple: true });
  setField(state, leadId, list.id, ['one']);
  updateDefinition(state, list.id, { label: 'Переименован', choices: [{ id: 'one', label: 'Новое имя' }, { id: 'two', label: 'Второй' }] });
  assert.deepEqual(readField(state, state.leads[leadId], list.id), ['one']);
  assert.throws(() => updateDefinition(state, list.id, { choices: [{ id: 'two', label: 'Второй' }] }), /несовместимо/);
  setField(state, leadId, SUITABLE_FIELD, null);
  assert.equal(readField(state, state.leads[leadId], SUITABLE_FIELD), null);
});
test('зависимости, удалённые поля и порты блокируют публикацию, повторное сохранение этапа не создаёт событие', () => {
  const { state, leadId } = setup();
  const funnel = state.funnels.find(item => item.id === REVIEW_FUNNEL)!;
  const process = funnel.automations![0];
  assert.ok(fieldDependencies(state, SUITABLE_FIELD).length >= 2);
  updateDefinition(state, SUITABLE_FIELD, { label: 'Новое название' });
  assert.deepEqual(validateAutomation(process, funnel.stages.map(stage => stage.id), processFields(state, funnel.id)), []);
  assert.deepEqual(domainChanges(state, structuredClone(state)), []);
  const trigger = process.nodes[0];
  assert.match(connectionIssue(process, process.nodes[1].id, trigger.id, 'next'), /Вход/);
  updateDefinition(state, SUITABLE_FIELD, { retired: true });
  assert.throws(() => publishAutomation(state, funnel.id, process, JSON.stringify(process)), /поле/i);
  assert.equal(state.leads[leadId].active, true);
});
test('файлы: проверяется расширение, MIME и фактический размер', () => {
  const def: FieldDefinition = { id: 'file', key: 'file', source: 'custom', label: 'Файл', type: 'file', scope: 'lead', section: 'Поля' };
  assert.equal(validateUpload({ name: 'resume.pdf', type: 'application/pdf', size: 1024 }, def), '');
  assert.ok(validateUpload({ name: 'file.exe', type: 'application/octet-stream', size: 1024 }, def));
  assert.ok(validateUpload({ name: 'resume.pdf', type: 'application/pdf', size: 11 * 1048576 }, def));
});
test('копия воронки получает независимые поля участия, перенесённые ссылки и неопубликованные процессы', () => {
  const { state } = setup(); duplicateFunnel(state, REVIEW_FUNNEL);
  const copy = state.funnels.at(-1)!;
  const field = Object.values(state.definitions).find(def => def.funnelId === copy.id && def.label === 'Подходит?')!;
  assert.ok(field); assert.notEqual(field.id, SUITABLE_FIELD);
  assert.ok(copy.bindings.some(binding => binding.fieldId === field.id));
  for (const process of copy.automations!) {
    assert.equal(process.published, undefined);
    assert.deepEqual(validateAutomation(process, copy.stages.map(stage => stage.id), processFields(state, copy.id)), []);
    assert.ok(!JSON.stringify(process).includes(SUITABLE_FIELD));
  }
});
test('черновик не меняет опубликованный снимок, реальные изменения поля запускают правило один раз', () => {
  const { state, transaction, leadId } = setup();
  const def = createCustomField(state, REVIEW_FUNNEL, { label: 'Новый флаг', type: 'boolean', scope: 'lead', section: 'Поля' });
  const trigger = createNode('field-changed', { x: 0, y: 0 }); trigger.config.field = def.id;
  const notify = createNode('notify', { x: 0, y: 200 }); notify.config = { action: 'notify', subject: 'Флаг изменён', message: `{{${def.id}}}`, recipient: 'Борис Ромашов' };
  const end = createNode('end', { x: 0, y: 400 });
  const process: Automation = { id: 'flag-rule', name: 'Правило флага', version: 1, nodes: [trigger, notify, end], edges: [{ id: 'a', source: trigger.id, target: notify.id, branch: 'next', title: '' }, { id: 'b', source: notify.id, target: end.id, branch: 'next', title: '' }], viewport: { x: 0, y: 0, zoom: 1 } };
  const published = publishAutomation(state, REVIEW_FUNNEL, process, null);
  published.nodes[1].config.subject = 'Изменённый черновик';
  assert.equal(published.published!.nodes[1].config.subject, 'Флаг изменён');
  transaction(next => setField(next, leadId, def.id, false));
  assert.equal(Object.values(state.notifications!).filter(item => item.title === 'Флаг изменён').length, 1);
  transaction(next => setField(next, leadId, def.id, false));
  assert.equal(Object.values(state.notifications!).filter(item => item.title === 'Флаг изменён').length, 1);
});
test('деньги и даты сравниваются типизированно, совместимая смена текстового типа сохраняет данные', () => {
  const { state, leadId } = setup();
  const def = createCustomField(state, REVIEW_FUNNEL, { label: 'Описание', type: 'text', scope: 'lead', section: 'Поля' });
  setField(state, leadId, def.id, 'Содержимое'); updateDefinition(state, def.id, { type: 'textarea' });
  assert.equal(readField(state, state.leads[leadId], def.id), 'Содержимое');
  assert.throws(() => updateDefinition(state, def.id, { type: 'number' }), /несовместимо/);
  const condition = (field: string, value: string) => ({ id: 'g', type: 'group' as const, mode: 'and' as const, children: [{ id: 'r', type: 'rule' as const, field, operator: 'gt' as const, value }] });
  const lead = { id: '1', name: '', stageId: '', tasks: [], notifications: [], fields: { salary: { amount: 123, currency: 'RUB' }, date: '2026-11-12' } };
  assert.equal(evaluate(condition('salary', '100'), lead, [{ value: 'salary', label: 'Деньги', type: 'money' }]), true);
  assert.equal(evaluate(condition('date', '2026-11-11'), lead, [{ value: 'date', label: 'Дата', type: 'date' }]), true);
});
