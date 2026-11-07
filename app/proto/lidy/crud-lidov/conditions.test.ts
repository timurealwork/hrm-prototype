import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLeads } from './data.ts';
import { getEmploymentValue, makeEmployment } from './employment.ts';
import { fieldOptions, invalidCondition, matchesCondition, newCondition, operatorsForField, withOperator, type Condition } from './conditions.ts';

const lead = { ...makeLeads()[1], name: 'Иван Петров', owner: 'Анна Смирнова', phone: '+7 900 001-02-03', birthDate: '1994-05-12', source: 'Telegram' as const, city: 'Москва', comment: 'Связаться утром' };
const employment = { ...makeEmployment(lead), stage: 'На проверке СС' as const, inn: '001234567890', lastActivity: '2026-10-22T12:30:00.000Z', comment: 'Паспорт исправлен', passportPhoto: { name: 'passport.txt' }, housingRequired: false };
const match = (condition: Condition) => matchesCondition(lead, condition, employment);

test('каталог использует восемь этапов ТУ, четыре комплекта и пять статусов передачи', () => {
  assert.deepEqual(fieldOptions('stage'), ['Не загрузили', 'Ожидают модерации', 'Правки в документах', 'Правки у рекрутёра', 'На проверке СС', 'На проверке в 1С', 'Утверждены', 'Не утверждены']);
  assert.deepEqual(fieldOptions('documentState'), ['Нет документов', 'Неполный комплект', 'С замечаниями', 'Полный комплект']);
  assert.deepEqual(fieldOptions('transferStatus'), ['Не отправляли', 'Проверка', 'Отправляется', 'Отправлено', 'Ошибка']);
});

test('операторы соответствуют типам полей', () => {
  const expected: [string, string[]][] = [['city', ['contains', 'notcontains', 'equal', 'not', 'filled', 'empty']], ['inn', ['equal', 'not', 'filled', 'empty']], ['birthDate', ['between', 'less', 'greater', 'filled', 'empty']], ['stage', ['equal', 'not', 'in']], ['gender', ['equal', 'not']], ['housingRequired', ['equal']], ['passportPhoto', ['filled', 'empty']], ['education', ['filled', 'empty']], ['comment', ['contains', 'filled', 'empty']]];
  for (const [key, ops] of expected) assert.deepEqual(operatorsForField(key).map(([value]) => value), ops, key);
});

test('текст и комментарии: регистр, отрицание, пустота и совмещённые общие замечания', () => {
  assert.equal(match({ field: 'city', op: 'contains', value: 'МОСК' }), true);
  assert.equal(match({ field: 'city', op: 'notcontains', value: 'казань' }), true);
  assert.equal(match({ field: 'city', op: 'equal', value: 'МОСКВА' }), true);
  assert.equal(match({ field: 'city', op: 'not', value: 'Москва' }), false);
  assert.equal(match({ field: 'comment', op: 'contains', value: 'исправлен' }), true);
  assert.equal(match({ field: 'comment', op: 'contains', value: 'утром' }), true);
  assert.equal(match({ field: 'telegram', op: 'filled' }), true);
  assert.equal(match({ field: 'max', op: 'empty' }), true);
});

test('маска сравнивает полные цифры без удаления ведущих нулей и обрезания хвоста', () => {
  assert.equal(match({ field: 'inn', op: 'equal', value: '0012 3456 7890' }), true);
  assert.equal(match({ field: 'inn', op: 'equal', value: '00123456789099' }), false);
  assert.equal(match({ field: 'inn', op: 'equal', value: '1234567890' }), false);
  assert.equal(match({ field: 'inn', op: 'not', value: '00123456789099' }), true);
  assert.equal(match({ field: 'phone', op: 'equal', value: '79000010203' }), true);
});

test('boolean false — значение «Нет», а не отсутствующее условие', () => {
  assert.equal(match({ field: 'housingRequired', op: 'equal', value: 'false' }), true);
  assert.equal(match({ field: 'housingRequired', op: 'equal', value: 'Нет' }), true);
  assert.equal(match({ field: 'housingRequired', op: 'equal', value: 'true' }), false);
  assert.equal(match({ field: 'excluded', op: 'equal', value: 'Нет' }), true);
  assert.equal(invalidCondition({ field: 'housingRequired', op: 'equal', value: 'false' }), false);
  assert.equal(match({ field: 'housingRequired', op: 'filled' }), true);
  assert.equal(match({ field: 'housingRequired', op: 'empty' }), false);
});

test('файлы и повторяемая группа: наличие не зависит от строкового описания', () => {
  assert.equal(match({ field: 'passportPhoto', op: 'filled' }), true);
  assert.equal(match({ field: 'passportPhoto', op: 'empty' }), false);
  assert.equal(match({ field: 'snilsScan', op: 'empty' }), true);
  assert.equal(match({ field: 'education', op: 'empty' }), true);
  assert.equal(matchesCondition(lead, { field: 'education', op: 'filled' }, { ...employment, education: [{ id: 'a', kind: 'Аттестат' }] }), true);
  assert.equal(getEmploymentValue(lead, { ...employment, additionalDocument: { name: 'hidden.txt' } }, 'additionalDocument'), '');
});

test('даты до/после и диапазон; ISO-время сравнивается по дню', () => {
  assert.equal(match({ field: 'lastActivity', op: 'less', value: '2026-10-23' }), true);
  assert.equal(match({ field: 'lastActivity', op: 'greater', value: '2026-10-21' }), true);
  assert.equal(match({ field: 'lastActivity', op: 'greater', value: '2026-10-22' }), false);
  assert.equal(match({ field: 'birthDate', op: 'less', value: '1994-05-12' }), false);
  assert.equal(match({ field: 'passportIssueDate', op: 'less', value: '2026-10-23' }), false);
  const range: Condition[] = [{ field: 'lastActivity', op: 'greater', value: '2026-10-21' }, { field: 'lastActivity', op: 'less', value: '2026-10-23' }];
  assert.equal(range.every(match), true);
  assert.equal(match({ field: 'lastActivity', op: 'between', from: '2026-10-22', to: '2026-10-22' }), true);
  assert.equal(match({ field: 'lastActivity', op: 'between', from: '2026-10-23', to: '2026-10-24' }), false);
  assert.equal(invalidCondition({ field: 'birthDate', op: 'between', from: '2026-10-23', to: '2026-10-22' }), true);
  assert.equal(invalidCondition({ field: 'birthDate', op: 'between', from: '2026-02-30', to: '2026-03-01' }), true);
});

test('этап ТУ не подменяется основным; one-of, Я, multiple conditions используют один лид', () => {
  assert.equal(match({ field: 'stage', op: 'equal', value: 'На проверке СС' }), true);
  assert.equal(matchesCondition(lead, { field: 'stage', op: 'equal', value: lead.stage }), true);
  assert.equal(match({ field: 'stage', op: 'in', values: ['Правки у рекрутёра', 'На проверке СС'] }), true);
  assert.equal(match({ field: 'stage', op: 'in', values: ['Не загрузили', 'Утверждены'] }), false);
  assert.equal(match({ field: 'owner', op: 'equal', value: 'Я' }), true);
  assert.equal(match({ field: 'owner', op: 'in', values: ['Я'] }), true);
  const conditions: Condition[] = [{ field: 'stage', op: 'equal', value: 'На проверке СС' }, { field: 'owner', op: 'equal', value: 'Я' }, { field: 'documentState', op: 'equal', value: 'Неполный комплект' }];
  assert.equal(conditions.every(match), true);
  assert.equal([...conditions, { field: 'excluded', op: 'equal', value: 'true' } as Condition].every(match), false);
});

test('числовой ID не сортируется лексикографически', () => {
  assert.equal(match({ field: 'id', op: 'greater', value: '99' }), true);
  assert.equal(match({ field: 'id', op: 'less', value: '99999' }), true);
});

test('регрессия источников массового подбора: in/notin, пустой, filled/empty', () => {
  const blank = { ...lead, source: '' as const };
  assert.deepEqual(newCondition('source'), { field: 'source', op: 'in', value: '', values: [], from: '', to: '' });
  for (const [target, present] of [[lead, true], [blank, false]] as const) {
    assert.equal(matchesCondition(target, { field: 'source', op: 'in', values: ['Telegram', 'hh.ru'] }), present);
    assert.equal(matchesCondition(target, { field: 'source', op: 'notin', values: ['Telegram'] }), !present);
    assert.equal(matchesCondition(target, { field: 'source', op: 'filled' }), present);
    assert.equal(matchesCondition(target, { field: 'source', op: 'empty' }), !present);
    assert.equal(matchesCondition(target, { field: 'source', op: 'notin', values: [] }), false);
  }
  assert.equal(matchesCondition(lead, { field: 'city', op: 'contains', value: 'моск' }), true);
  assert.equal(matchesCondition(lead, { field: 'owner', op: 'equal', value: 'Анна Смирнова' }), true);
});

test('валидация незаполненных условий и смена оператора не мутируют исходник', () => {
  assert.equal(invalidCondition(newCondition('source')), true);
  assert.equal(invalidCondition({ field: 'city', op: 'equal', value: '  ' }), true);
  assert.equal(invalidCondition({ field: 'inn', op: 'empty' }), false);
  assert.equal(invalidCondition({ field: 'stage', op: 'in', values: ['На проверке СС'] }), false);
  const before: Condition = { field: 'city', op: 'contains', value: 'Москва' };
  const after = withOperator(before, 'equal');
  assert.equal(before.op, 'contains');
  assert.equal(after.op, 'equal');
  assert.equal(after.value, 'Москва');
  assert.deepEqual(withOperator({ field: 'source', op: 'in', values: ['Telegram'] }, 'notin').values, ['Telegram']);
  assert.equal(withOperator({ field: 'stage', op: 'in', values: ['На проверке СС'] }, 'equal').value, '');
});
