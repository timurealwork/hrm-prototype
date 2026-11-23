import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { projectLead } from '../../../../lib/hrm/selectors.ts';
import { idForKey } from '../../../../lib/hrm/field-registry.ts';
import { filterFields, filterInputKind, filterValueOptions, matchFilterCondition, conditionError, createFilterCondition, filterOperators, retainedOptions, type FilterField } from './filter-model.ts';
import { dateTimeFilterInput, dateTimeFilterValue } from './filter-temporal.ts';
import { withOperator } from './conditions.ts';
import type { Condition } from './conditions.ts';
import type { Lead } from './data.ts';
import { allLeadsTab, fallbackActivePresetId, getPresetTabs, initialWorkspace, resolveLeadColumnIds, visibleLeads } from '../../../../components/design-lab/lead-model.ts';
import { readWorkspaces } from '../../../../components/design-lab/workspace-storage.ts';

test('сохранённый пользовательский пресет остаётся активным после загрузки', () => {
  const state = createSeed();
  const fields = filterFields(state, 'mass');
  const leads = Object.values(state.leads)
    .filter(record => record.funnelId === 'mass' && !record.archived)
    .map(record => projectLead(state, record));
  const [first] = leads;
  const workspace = {
    ...initialWorkspace(),
    active: 'one-lead',
    presets: [{
      id: 'one-lead',
      name: 'Конкретный лид',
      conditions: [{ field: 'id', op: 'equal', value: String(first.id) }],
      includeArchive: false,
    }],
  };
  const restored = readWorkspaces(JSON.stringify({ mass: workspace })).mass;

  assert.deepEqual(restored.presets, workspace.presets);
  assert.equal(restored.active, 'one-lead');
  assert.deepEqual(visibleLeads(state, leads, restored, fields).map(lead => lead.id), [first.id]);
});

test('у пресетов отдельный порядок колонок, старые пресеты наследуют колонки воронки', () => {
  const available = ['name', 'phone', 'city', 'source'];
  const preset = { name: 'Контакты', conditions: [], includeArchive: false };
  const restored = readWorkspaces(JSON.stringify({
    mass: {
      ...initialWorkspace(), columns: ['name', 'city'], active: 'contacts',
      presets: [
        { ...preset, id: 'contacts', columns: ['phone', 'firstName', 'lastName', 'removed'] },
        { ...preset, id: 'source', columns: ['source', 'name'] },
        { ...preset, id: 'old' },
        { ...preset, id: 'removed', columns: ['removed'] },
        { ...preset, id: 'invalid', columns: ['phone', 42] },
      ],
    },
  })).mass;

  assert.equal(restored.active, 'contacts');
  assert.deepEqual(restored.presets[0].columns, ['phone', 'name', 'removed']);
  assert.deepEqual(restored.presets.map(item => resolveLeadColumnIds(available, restored.columns, item.columns)), [
    ['phone', 'name'], ['source', 'name'], ['name', 'city'], ['name', 'city'], ['name', 'city'],
  ]);
});

test('скрытый или удалённый активный пресет при загрузке возвращает вкладку «Все»', () => {
  const workspace = {
    ...initialWorkspace(), columns: ['stage'], active: 'hidden', hiddenPresetIds: ['hidden'],
    presets: [{ id: 'hidden', name: 'Скрытый', conditions: [], includeArchive: false }],
  };
  const restored = readWorkspaces(JSON.stringify({ hidden: workspace, removed: { ...workspace, active: 'removed' } }));
  assert.equal(restored.hidden.active, null);
  assert.equal(restored.removed.active, null);
  assert.deepEqual(resolveLeadColumnIds(['city', 'name'], restored.hidden.columns), ['name', 'city']);
  assert.equal(readWorkspaces(JSON.stringify(restored)).hidden.presets.length, 1);
});

test('«Все» сохраняет порядок и видимость отдельно для каждой воронки', () => {
  const presets = [{ id: 'first', name: 'Первый', conditions: [], includeArchive: false }, { id: 'second', name: 'Второй', conditions: [], includeArchive: false }];
  const workspace = { ...initialWorkspace(), presets };
  const restored = readWorkspaces(JSON.stringify({
    mass: { ...workspace, allTabIndex: 1, hiddenPresetIds: [allLeadsTab, 'first'], active: 'first' },
    office: workspace,
  }));
  assert.deepEqual(getPresetTabs(restored.mass.presets, restored.mass.allTabIndex).map(tab => tab.id), ['first', allLeadsTab, 'second']);
  assert.deepEqual(getPresetTabs(restored.office.presets, restored.office.allTabIndex).map(tab => tab.id), [allLeadsTab, 'first', 'second']);
  assert.equal(restored.mass.active, 'second');
  assert.equal(fallbackActivePresetId(presets, [allLeadsTab, 'first', 'second']), null);
  assert.equal(restored.office.active, null);
});

test('столбец этапа возвращается в прежнее представление один раз и сохраняет выбор колонок пресета', () => {
  const legacy = {
    ...initialWorkspace(), stageColumnInitialized: undefined, columns: ['name', 'phone'],
    presets: [{ id: 'phone', name: 'Контакты', conditions: [], includeArchive: false, columns: ['phone'] }],
  };
  const { mass } = readWorkspaces(JSON.stringify({ mass: legacy }));
  assert.deepEqual(mass.columns, ['name', 'stage', 'phone']);
  assert.deepEqual(mass.presets[0].columns, ['phone']);
  mass.columns = ['name', 'phone'];
  assert.deepEqual(readWorkspaces(JSON.stringify({ mass })).mass.columns, ['name', 'phone']);
});

test('каталог независимо от строк и этапов: stable ID, scope, disabled, retired и изоляция', () => {
  const state = createSeed();
  const record = Object.values(state.leads).find(l => l.funnelId === 'mass')!;
  for (const [id, scope] of [['future', 'candidate'], ['local', 'lead'], ['off', 'lead'], ['old', 'lead'], ['foreign', 'lead']] as const) {
    state.definitions[id] = { id, key: id, label: id, type: 'enum', scope, source: '1c', section: '', retired: id === 'old' };
    state.funnels.find(f => f.id === (id === 'foreign' ? 'office' : 'mass'))!.bindings.push({ fieldId: id, enabled: id !== 'off', required: false, fromStageId: 'mass:3' });
  }
  state.candidates[record.candidateId].values.future = { value: 'Будущее' };
  record.values.local = { value: 'Участие' };
  const fields = filterFields(state, 'mass');
  assert.equal(fields.filter(f => f.key === 'name').length, 1);
  assert.deepEqual(fields.filter(f => ['future', 'local', 'off', 'old', 'foreign'].includes(f.id)).map(f => f.id), ['future', 'local']);
  const lead = projectLead(state, record);
  assert.equal(matchFilterCondition(lead, { field: 'future', op: 'equal', value: 'Будущее' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'local', op: 'equal', value: 'Участие' }, fields), true);
  assert.deepEqual(fields.find(f => f.id === 'future')!.options, ['Будущее']);
  state.leads = {};
  assert.equal(filterFields(state, 'mass').some(f => f.id === 'future'), true);
  assert.deepEqual(filterFields(state, 'mass').find(f => f.id === 'future')!.options, []);
  assert.deepEqual(fields.find(f => f.id === 'stage')!.options, ['Новый', 'Первый контакт', 'Собеседование', 'Оффер', 'Архив']);
});

const lead = { id: 1 } as Lead;
function field(type: FilterField['type'], raw: unknown, extra: Partial<FilterField> = {}): FilterField { return { id: 'a', key: 'a', label: 'A', type, options: [], read: () => raw, ...extra }; }
function match(f: FilterField, c: Omit<Condition, 'field'>) { return matchFilterCondition(lead, { field: 'a', ...c }, [f]); }
test('число, дата, 0/false, массивы и отрицательные наборы', () => {
  assert.equal(match(field('number', 0), { op: 'filled' }), true);
  for (const empty of [undefined, null, '', '  ']) {
    assert.equal(match(field('number', empty), { op: 'equal', value: '0' }), false);
    assert.equal(match(field('number', empty), { op: 'not', value: '0' }), true);
  }
  assert.equal(match(field('boolean', false), { op: 'filled' }), true);
  assert.equal(match(field('boolean', false), { op: 'equal', value: 'false' }), true);
  assert.equal(match(field('number', 0), { op: 'between', from: '0', to: '2' }), true);
  assert.equal(match(field('number', 12), { op: 'less', value: '2' }), false);
  assert.equal(match(field('date', '2026-11-03T12:00:00Z'), { op: 'between', from: '2026-11-03', to: '2026-11-03' }), true);
  assert.equal(match(field('multi', ['A', 'B']), { op: 'in', values: ['C', 'B'] }), true);
  assert.equal(match(field('multi', []), { op: 'notin', values: ['B'] }), true);
  assert.equal(match(field('enum', undefined), { op: 'notin', values: ['B'] }), true);
  for (const type of ['file', 'repeat', 'presence'] as const) {
    assert.equal(match(field(type, []), { op: 'empty' }), true);
    assert.equal(match(field(type, [{ name: 'a' }]), { op: 'filled' }), true);
    assert.deepEqual(filterOperators(field(type, null)).map(([op]) => op), ['filled', 'empty']);
  }
});
test('текст, комментарий, маска, телефон, почта и сотрудник', () => {
  for (const type of ['text', 'comment'] as const) assert.equal(match(field(type, 'Москва'), { op: 'contains', value: 'МОСК' }), true);
  assert.equal(match(field('masked', '+7 (900) 001-02-03', { key: 'phone' }), { op: 'equal', value: '89000010203' }), true);
  assert.equal(match(field('masked', '0012 3456', { mask: 'XXXX XXXX' }), { op: 'equal', value: '00123456' }), true);
  assert.equal(match(field('email', ' A@Example.ru '), { op: 'equal', value: 'a@example.ru' }), true);
  assert.equal(match(field('employee', 'Анна Смирнова'), { op: 'equal', value: 'Я' }), true);
  assert.equal(match(field('employee', ''), { op: 'equal', value: 'Не назначен' }), true);
  for (const type of ['enum', 'choice'] as const) assert.equal(match(field(type, 'A'), { op: 'notin', values: ['B'] }), true);
});
test('валидация и сброс несовместимых параметров', () => {
  const error = (type: FilterField['type'], c: Omit<Condition, 'field'>) => conditionError({ field: 'a', ...c }, field(type, ''));
  for (const value of ['NaN', 'Infinity', 'abc', '']) assert.ok(error('number', { op: 'equal', value }));
  assert.ok(error('date', { op: 'equal', value: '2026-02-30' }));
  assert.ok(error('number', { op: 'between', from: '2', to: '1' }));
  assert.ok(error('date', { op: 'between', from: '2026-11-04', to: '2026-11-03' }));
  assert.ok(error('boolean', { op: 'equal', value: '' }));
  assert.equal(error('number', { op: 'equal', value: '0' }), undefined);
  assert.ok(conditionError({ field: 'gone', op: 'empty' }));
  assert.equal(withOperator({ field: 'a', op: 'in', values: ['A'] }, 'equal').value, '');
  assert.deepEqual(createFilterCondition(field('boolean', false)).value, '');
  assert.equal(match(field('number', 3), { op: 'between', from: '8', to: '2' }), false);
});
test('старые системные пресеты и изоляция справочника сотрудника', () => {
  const state = createSeed();
  const fields = filterFields(state, 'employment');
  const record = Object.values(state.leads).find(l => l.funnelId === 'employment')!;
  assert.equal(matchFilterCondition(projectLead(state, record), { field: 'excluded', op: 'equal', value: String(record.archived) }, fields), true);
  assert.ok(fields.find(f => f.id === 'owner')!.options.includes('Я'));
  assert.equal(fields.find(f => f.id === 'stage')!.options.includes('Собеседование'), false);
  assert.equal(fields.find(f => f.id === 'stage')!.label, 'Этап трудоустройства');
  assert.equal(filterFields(state, 'mass').find(f => f.id === 'stage')!.label, 'Этап');
  assert.equal(filterFields(state, 'mass').find(f => f.id === 'city')!.label, 'Город');
});

test('составной тип фильтруется по наличию и не получает выдуманный справочник', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === 'mass')!;
  funnel.bindings.push({ fieldId: 'f035', enabled: true, required: false, fromStageId: 'mass:3' }, { fieldId: 'f049', enabled: true, required: false, fromStageId: 'mass:1' });
  const fields = filterFields(state, 'mass');
  for (const id of ['f035', 'f049']) {
    const field = fields.find(item => item.id === id);
    assert.ok(field, id);
    assert.equal(field.type, 'presence');
    assert.deepEqual(field.options, []);
    assert.deepEqual(filterOperators(field).map(([op]) => op), ['filled', 'empty']);
  }
  assert.deepEqual(retainedOptions(['Москва'], ['', 'Казань']), ['Москва', 'Казань']);
});

test('чтение ТУ совпадает с показанным значением, а активность не подменяет создание', () => {
  const state = createSeed();
  const record = Object.values(state.leads).find(item => item.funnelId === 'employment' && !item.archived)!;
  state.candidates[record.candidateId].values[idForKey('birthDate')] = { value: '2000-01-01' };
  record.values[idForKey('housingRequired')] = { value: false };
  record.values[idForKey('passportPhoto')] = { value: { name: 'passport.txt' } };
  record.values[idForKey('snilsScan')] = { value: null };
  record.values[idForKey('hasAdditionalContact')] = { value: false };
  record.values[idForKey('contactSurname')] = { value: 'Скрытый' };
  record.values[idForKey('comment')] = { value: 'Проверка комплекта' };
  const fields = filterFields(state, 'employment');
  const lead = projectLead(state, record);
  assert.equal(fields.find(item => item.id === 'phone')!.type, 'masked');
  assert.equal(fields.find(item => item.id === 'passportPhoto')!.type, 'file');
  assert.equal(fields.find(item => item.id === 'housingRequired')!.type, 'boolean');
  assert.equal(matchFilterCondition(lead, { field: 'age', op: 'greater', value: '0' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'housingRequired', op: 'filled' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'housingRequired', op: 'equal', value: 'false' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'passportPhoto', op: 'filled' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'snilsScan', op: 'empty' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'contactSurname', op: 'empty' }, fields), true);
  assert.equal(matchFilterCondition(lead, { field: 'comment', op: 'contains', value: 'комплекта' }, fields), true);
  const mass = Object.values(state.leads).find(item => item.funnelId === 'mass')!;
  mass.created = '2020-01-01T00:00:00.000Z';
  delete mass.lastActivity;
  state.events = state.events.filter(event => event.personId !== mass.candidateId && event.attemptId !== 'participation-' + mass.id);
  assert.equal(filterFields(state, 'mass').find(item => item.id === 'lastActivity')!.read(projectLead(state, mass)), undefined);
});

test('контролы следуют типу и оператору, включая радио, чекбоксы и заполненность', () => {
  for (const type of ['text', 'comment', 'masked', 'email', 'url', 'number', 'date', 'time', 'datetime', 'enum', 'choice', 'employee', 'multi', 'boolean', 'file', 'repeat', 'presence'] as const) {
    const f = field(type, undefined);
    assert.equal(filterInputKind(f, 'filled'), 'none');
    assert.equal(filterInputKind(f, 'empty'), 'none');
    assert.deepEqual(filterOperators(f).filter(([op]) => op === 'filled' || op === 'empty').map(([, label]) => label), ['Заполнено', 'Не заполнено']);
  }
  assert.equal(filterInputKind(field('boolean', false), 'equal'), 'select');
  assert.equal(filterInputKind(field('choice', 'A'), 'equal'), 'select');
  assert.equal(filterInputKind(field('enum', 'A'), 'in'), 'multi');
  assert.equal(filterInputKind(field('multi', []), 'notin'), 'multi');
  for (const type of ['number', 'date', 'time', 'datetime'] as const) {
    assert.equal(filterInputKind(field(type, ''), 'between'), type);
  }
  assert.deepEqual(filterValueOptions(field('boolean', false), { field: 'a', op: 'equal' }), ['true', 'false']);
});

test('справочники и множественный выбор определяются метаданными даже без строк', () => {
  const state = createSeed();
  const funnel = state.funnels.find(item => item.id === 'mass')!;
  for (const [id, type, multiple] of [
    ['radio', 'choice', false], ['checkboxes', 'enum', true],
    ['switch', 'boolean', false], ['clock', 'time', false],
    ['meeting', 'datetime', false], ['link', 'url', false],
  ] as const) {
    state.definitions[id] = { id, key: id, label: id, type, multiple, options: ['A', 'B'], scope: 'lead', source: '1c', section: '' };
    funnel.bindings.push({ fieldId: id, fromStageId: funnel.startStageId, enabled: true, required: false });
  }
  state.leads = {};
  const fields = filterFields(state, 'mass');
  assert.equal(fields.find(f => f.id === 'radio')!.type, 'choice');
  assert.equal(fields.find(f => f.id === 'checkboxes')!.type, 'multi');
  assert.deepEqual(fields.find(f => f.id === 'checkboxes')!.options, ['A', 'B']);
  assert.equal(fields.find(f => f.id === 'switch')!.type, 'boolean');
  assert.equal(fields.find(f => f.id === 'clock')!.type, 'time');
  assert.equal(fields.find(f => f.id === 'meeting')!.type, 'datetime');
  assert.equal(fields.find(f => f.id === 'link')!.type, 'url');
});

test('пустой справочник, сохранённые варианты и неполные почта/ссылка', () => {
  const empty = field('enum', '');
  assert.equal(conditionError({ field: 'a', op: 'equal', value: '' }, empty), 'Нет доступных вариантов');
  assert.equal(conditionError({ field: 'a', op: 'in', values: [] }, empty), 'Нет доступных вариантов');
  assert.equal(conditionError({ field: 'a', op: 'filled' }, empty), undefined);
  const old = { field: 'a', op: 'equal', value: 'Старый вариант' } as const;
  assert.equal(conditionError(old, empty), undefined);
  assert.deepEqual(filterValueOptions(empty, old), ['Старый вариант']);
  assert.equal(match(field('email', 'person@example.ru'), { op: 'contains', value: '@example' }), true);
  assert.ok(conditionError({ field: 'a', op: 'equal', value: '@example' }, field('email', '')));
  assert.equal(match(field('url', 'https://Example.ru/jobs/42'), { op: 'contains', value: '/jobs/' }), true);
  assert.equal(match(field('url', 'https://example.ru'), { op: 'notcontains', value: 'other.ru' }), true);
});

test('время и дата-время: границы, московский пояс, минуты и неверные значения', () => {
  assert.equal(match(field('time', '09:30'), { op: 'between', from: '09:30', to: '10:00' }), true);
  assert.equal(match(field('time', '00:00'), { op: 'equal', value: '00:00' }), true);
  assert.equal(match(field('time', '09:30:59'), { op: 'equal', value: '09:30' }), true);
  assert.equal(match(field('time', '09:30'), { op: 'greater', value: '10:00' }), false);
  assert.ok(conditionError({ field: 'a', op: 'between', from: '23:00', to: '01:00' }, field('time', '')));
  for (const value of ['24:00', '12:60', '9:30', '']) {
    assert.ok(conditionError({ field: 'a', op: 'equal', value }, field('time', '')));
  }
  const at = '2026-11-05T09:30:59Z';
  assert.equal(match(field('datetime', at), { op: 'equal', value: '2026-11-05T12:30:00+03:00' }), true);
  assert.equal(match(field('datetime', at), { op: 'between', from: '2026-11-05T12:30', to: '2026-11-05T12:30' }), true);
  assert.equal(match(field('datetime', at), { op: 'greater', value: '2026-11-05T13:00' }), false);
  assert.ok(conditionError({ field: 'a', op: 'between', from: '2026-11-05T12:00Z', to: '2026-11-05T13:00+03:00' }, field('datetime', '')));
  for (const value of ['2026-02-30T10:00', '2026-11-05T24:00', 'invalid']) {
    assert.ok(conditionError({ field: 'a', op: 'equal', value }, field('datetime', '')));
  }
  assert.equal(dateTimeFilterInput(at), '2026-11-05T12:30');
  assert.equal(dateTimeFilterValue('2026-11-05T12:30'), '2026-11-05T12:30:00+03:00');
  assert.equal(dateTimeFilterValue(''), '');
  assert.equal(dateTimeFilterInput(''), '');
});
