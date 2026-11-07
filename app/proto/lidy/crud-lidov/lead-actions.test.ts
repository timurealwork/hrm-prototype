import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { projectLead } from '../../../../lib/hrm/selectors.ts';
import { configureField, importProjection } from '../../../../lib/hrm/commands.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { prepareLeadUndo, prepareLeadStageChange } from './lead-actions.ts';

test('отмена назначения возвращает только HR, сохраняя новые сведения и этап', () => {
  const state = createSeed(), before = projectLead(state, state.leads[1301]);
  const after = { ...before, owner: 'Дмитрий Волков' };
  const current = { ...after, name: 'Иван Актуальный', stage: 'Первый контакт', city: 'Томск' };
  assert.deepEqual(prepareLeadUndo(current, { before, after }), { ...current, owner: before.owner });
  assert.equal(current.owner, 'Дмитрий Волков');
});
test('устаревшее назначение и изменённый архив не отменяются', () => {
  const state = createSeed(), before = projectLead(state, state.leads[1301]), after = { ...before, owner: 'Дмитрий Волков' };
  assert.equal(prepareLeadUndo({ ...after, owner: 'Мария Соколова' }, { before, after }), null);
  assert.equal(prepareLeadUndo({ ...after, archived: true }, { before, after }), null);
  assert.equal(prepareLeadUndo({ ...after, technical: true }, { before, after }), null);
});
test('отмена группы изменённых полей не перетирает более позднюю часть действия', () => {
  const state = createSeed(), before = projectLead(state, state.leads[1301]), after = { ...before, archived: true, reason: 'Отказ', previous: before.stage, stage: 'Архив' };
  assert.equal(prepareLeadUndo({ ...after, reason: 'Другая причина' }, { before, after }), null);
  assert.equal(prepareLeadUndo(after, { before, after })?.archived, false);
});
test('отмена восстановления не возвращает общие поля из старого архивного снимка', () => {
  const state = createSeed(), live = projectLead(state, state.leads[1301]);
  const before = { ...live, name: 'Старое Имя', archived: true, stage: 'Архив', reason: 'Отказ' };
  const after = { ...live, name: 'Иван Актуальный', stage: 'Первый контакт' };
  const restored = prepareLeadUndo(after, { before, after });
  assert.equal(restored?.name, 'Иван Актуальный');
  assert.equal(restored?.archived, true);
});
function archived() {
  const state = createSeed(), lead = projectLead(state, state.leads[1301]);
  importProjection(state, { ...lead, archived: true, previous: lead.stage, stage: 'Архив', reason: 'Отказ кандидата' });
  return { state, lead: projectLead(state, state.leads[1301]) };
}
test('архивный перевод возвращает участие на выбранный этап и сохраняет текущие общие поля', () => {
  const { state, lead } = archived();
  state.candidates[1301].values[idForKey('name')].value = 'Иван Актуальный';
  const before = structuredClone(state);
  const result = prepareLeadStageChange(state, lead, 'Первый контакт');
  assert.equal(result.error, null);
  assert.equal(result.lead.archived, false);
  assert.equal(result.lead.name, 'Иван Актуальный');
  assert.equal(result.lead.stage, 'Первый контакт');
  assert.deepEqual(state, before);
  importProjection(state, result.lead as unknown as Record<string, unknown>);
  assert.equal(projectLead(state, state.leads[1301]).name, 'Иван Актуальный');
  assert.equal(state.leads[1301].active, true);
});
test('архивный перевод проверяет обязательные данные, телефон оффера и неизвестный этап', () => {
  const { state, lead } = archived();
  state.candidates[1301].values[idForKey('city')].value = '';
  configureField(state, 'mass', idForKey('city'), 'mass:0', true);
  assert.match(prepareLeadStageChange(state, lead, 'Первый контакт').error!, /обязательные/);
  assert.match(prepareLeadStageChange(state, lead, 'Неизвестный').error!, /допустимый этап/);
  const other = archived();
  other.state.candidates[1301].values[idForKey('phone')].value = '';
  assert.match(prepareLeadStageChange(other.state, other.lead, 'Оффер').error!, /телефон/);
});
test('активное участие, технический архив и перевод в другой процесс блокируют восстановление', () => {
  const { state, lead } = archived();
  state.leads[9999] = { ...structuredClone(state.leads[1301]), id: 9999, active: true, archived: false, funnelId: 'office', stageId: 'office:0' };
  assert.match(prepareLeadStageChange(state, lead, 'Первый контакт').error!, /активный лид/);
  delete state.leads[9999]; state.leads[1301].technical = true;
  assert.match(prepareLeadStageChange(state, lead, 'Первый контакт').error!, /Технический/);
  state.leads[1301].technical = false; state.leads[1301].closureReason = 'transferred';
  assert.match(prepareLeadStageChange(state, lead, 'Первый контакт').error!, /переводом/);
});
