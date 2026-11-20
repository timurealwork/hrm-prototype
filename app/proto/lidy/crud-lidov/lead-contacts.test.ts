import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { projectLead } from '../../../../lib/hrm/selectors.ts';
import { contactReadOnlyReason, saveLeadContact } from '../../../../lib/hrm/lead-contacts.ts';
import { allMatches, findMatches, setMatchDecision } from '../../../../lib/hrm/matches.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';

function editable() {
  const state = createSeed();
  const record = Object.values(state.leads).find(lead => lead.active && !lead.technical)!;
  for (const field of ['email', 'max']) {
    const value = state.candidates[record.candidateId].values[idForKey(field)];
    if (value) value.confirmed = false;
  }
  return { state, record };
}

test('редактор контактов добавляет MAX и меняет почту, сохраняя другие данные и историю', () => {
  const { state, record } = editable();
  const before = projectLead(state, record);
  saveLeadContact(state, record.id, 'max', 'https://max.ru/u/test-profile', before.max ?? '');
  saveLeadContact(state, record.id, 'email', 'updated@example.ru', before.email);
  const after = projectLead(state, record);
  assert.equal(after.max, 'https://max.ru/u/test-profile');
  assert.equal(after.email, 'updated@example.ru');
  assert.equal(after.phone, before.phone);
  assert.equal(after.owner, before.owner);
  assert.equal(after.stage, before.stage);
  assert.equal(state.events[0].changes?.[0].after, 'updated@example.ru');
  assert.equal(projectLead(JSON.parse(JSON.stringify(state)), record).email, 'updated@example.ru');
});

test('редактор контактов отклоняет неверную почту, конфликт значений и подтверждённый контакт', () => {
  const { state, record } = editable();
  const before = projectLead(state, record).email;
  assert.throws(() => saveLeadContact(state, record.id, 'email', 'invalid', before), /корректный/);
  saveLeadContact(state, record.id, 'email', 'current@example.ru', before);
  assert.throws(() => saveLeadContact(state, record.id, 'email', 'stale@example.ru', before), /уже изменён/);
  state.candidates[record.candidateId].values[idForKey('email')].confirmed = true;
  assert.ok(contactReadOnlyReason(state, record.id, 'email'));
  assert.throws(() => saveLeadContact(state, record.id, 'email', 'other@example.ru', 'current@example.ru'), /Подтверждённый/);
  assert.equal(projectLead(state, record).email, 'current@example.ru');
});

test('редактор контактов не меняет архивного кандидата', () => {
  const { state, record } = editable();
  record.active = false; record.archived = true;
  assert.throws(() => saveLeadContact(state, record.id, 'max', 'https://max.ru/u/profile', ''), /только для просмотра/);
});

test('email достаточен для создания лида и выявляет совпадения независимо от регистра', () => {
  const state = createSeed();
  const draft = { name: 'Кандидат по почте', phone: '', telegram: '', email: 'Candidate@example.ru', city: '', source: '' };
  const first = createCandidateLead(state, 'mass', draft);
  const duplicate = { ...draft, name: 'Второй кандидат', email: ' candidate@EXAMPLE.RU ' };

  assert.equal(projectLead(state, state.leads[first.leadId]).email, draft.email);
  assert.deepEqual(findMatches(state, duplicate).map(({ candidate, reasons }) => [candidate.id, reasons]), [[first.candidateId, ['Email']]]);
  assert.throws(() => createCandidateLead(state, 'mass', duplicate), /Найдены совпадения/);
  assert.throws(() => createCandidateLead(state, 'mass', { ...draft, email: 'invalid' }), /Проверьте email/);

  const second = createCandidateLead(state, 'mass', duplicate, true);
  const pair = () => allMatches(state).find(match => match.a === first.candidateId && match.b === second.candidateId);
  assert.deepEqual(pair()?.reasons, ['Email']);
  setMatchDecision(state, first.candidateId, second.candidateId, 'Не дубликат');
  assert.equal(pair()?.changed, false);
  for (const id of [first.candidateId, second.candidateId]) state.candidates[id].values[idForKey('email')].value = 'other@example.ru';
  assert.equal(pair()?.changed, true);
});
