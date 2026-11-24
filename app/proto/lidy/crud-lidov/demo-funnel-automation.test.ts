import assert from 'node:assert/strict';
import test from 'node:test';
import { createNode, nodeLibrary, type Automation, type AutomationNode } from '../../../../lib/automation/model.ts';
import { publishAutomation } from '../../../../lib/automation/storage.ts';
import { completeTask, reconcileAutomations, unpackRun } from '../../../../lib/automation/live.ts';
import { ensureOfficeHiring, OFFICE_HIRING_ID } from '../../../../lib/automation/office-hiring.ts';
import { startSimulation, stepSimulation } from '../../../../lib/automation/runtime.ts';
import { assertInvariants, configureField, setField, snapshotLead, transitionError } from '../../../../lib/hrm/commands.ts';
import { processFields, readField } from '../../../../lib/hrm/custom-fields.ts';
import { emptyDraft } from '../../../../lib/hrm/drafts.ts';
import { createCandidateLead } from '../../../../lib/hrm/transfer.ts';
import { demoFieldId } from '../../../../lib/hrm/demo-funnels.ts';
import { changeFunnelStatus, duplicateFunnel, funnelTemplates, saveFunnel, setFunnelTemplate } from '../../../../lib/hrm/funnels.ts';
import { migrateLegacy, STORAGE_KEY } from '../../../../lib/hrm/migrate.ts';
import { fieldRequirementStart, setFieldRequirement, resetFieldRequirements } from '../../../../lib/hrm/field-requirements.ts';
import type { FieldType, HrmState } from '../../../../lib/hrm/model.ts';
import { createSeed } from '../../../../lib/hrm/seed.ts';
import { candidateCardFields } from '../../../../lib/hrm/selectors.ts';
import { createStageGraph } from '../../../../lib/hrm/stage-transitions.ts';
import { packWorkspace } from '../../../../lib/hrm/storage.ts';
import { applyLeadAction } from '../../../../components/design-lab/lead-model.ts';

const mass = 'demo-mass-recruiting';
const office = 'demo-office-recruiting';
const resultField = demoFieldId('documentStatus');
const owner = 'Борис Ромашов';
const cohort = (state: HrmState, funnelId: string) => Object.values(state.leads).filter(lead => lead.funnelId === funnelId);
const reload = (state: HrmState) => migrateLegacy(key => key === STORAGE_KEY ? JSON.stringify(packWorkspace(state)) : null);
const newFunnel = (state: HrmState, program = mass, random = 0.99) =>
  saveFunnel(state, { title: 'Подбор персонала', description: '' }, program, undefined, () => random);

function createHiringLead(state: HrmState, suffix: string) {
  const before = structuredClone(state);
  const { leadId } = createCandidateLead(state, OFFICE_HIRING_ID, {
    ...emptyDraft(), name: 'Тестовый Кандидат', email: `hiring-${suffix}@example.test`,
  });
  reconcileAutomations(before, state);
  return state.leads[leadId];
}

function chain(...items: [AutomationNode['kind'], AutomationNode['config']][]): Automation {
  const nodes = items.map(([kind, config], index) => {
    const node = createNode(kind, { x: 0, y: index * 180 });
    return { ...node, config: { ...node.config, ...config } };
  });
  return {
    id: crypto.randomUUID(), name: 'Проверка автоматизации', version: 1,
    viewport: { x: 0, y: 0, zoom: 1 },
    nodes, edges: nodes.slice(1).map((target, index) => ({
      id: crypto.randomUUID(), source: nodes[index].id, target: target.id, branch: 'next', title: '',
    })),
  };
}

test('новая воронка получает 40–60 кандидатов своего процесса без пересечений, пул пополняется', () => {
  const state = createSeed();
  const first = newFunnel(state), second = newFunnel(state), other = newFunnel(state, office, 0);
  assert.equal(state.demoCandidatePools![mass].length, 120);
  assert.equal(state.demoCandidatePools![office].length, 120);
  const replenished = newFunnel(state);
  assert.equal(state.demoCandidatePools![mass].length, 240);
  for (const [funnel, count] of [[first, 60], [second, 60], [other, 40], [replenished, 60]] as const) {
    const leads = cohort(state, funnel.id);
    assert.equal(leads.length, count);
    assert.ok(leads.every(lead => lead.stageId === funnel.startStageId && lead.automationOnActivation
      && state.demoCandidatePools![funnel.programId].includes(lead.candidateId)));
  }
  assertInvariants(state);
  const restored = reload(state);
  assert.deepEqual(restored.demoCandidatePools, state.demoCandidatePools);
  assert.deepEqual(cohort(restored, first.id), cohort(state, first.id));
  saveFunnel(restored, { title: 'Обновлённая воронка', description: '' }, mass, first.id);
  assert.equal(cohort(restored, first.id).length, 60);
});

test('блоки карточки содержат все типы полей и сохраняют их значения по ID на карте и в автоматизации', () => {
  const state = createSeed();
  const funnel = newFunnel(state, mass, 0);
  const lead = cohort(state, funnel.id)[0];
  const groups = candidateCardFields(state, lead);
  assert.deepEqual(groups.map(group => group.title), ['Личные данные', 'Контакты', 'Паспорт', 'Образование и опыт', 'Документы и согласия', 'Проверка HR']);
  assert.deepEqual(groups[2].fields.map(field => field.definition.label),
    ['Серия паспорта', 'Номер паспорта', 'Дата выдачи', 'Кем выдан', 'Код подразделения', 'Адрес регистрации', 'Скан паспорта']);
  const sample: Record<FieldType, unknown> = {
    text: 'Пример', masked: '000000', date: '2000-06-15', time: '20:35',
    datetime: '2026-11-23T12:10:05.000Z', url: 'https://example.test/profile', enum: 'Проверен', choice: 'Мужской',
    boolean: false, file: [{ id: 'demo-file', name: 'example.txt', size: 10, mime: 'text/plain' }],
    comment: 'Комментарий', repeat: [{ id: 'education-entry', kind: 'Диплом СПО' }], number: 0,
    textarea: 'Первая строка\nВторая строка', richtext: '**Итог**', address: 'Демо-улица, 10',
    money: { amount: 64000, currency: 'RUB' }, email: 'test@example.test', phone: '+70000000001',
    employee: owner, entity: cohort(state, funnel.id)[1].candidateId,
  };
  const fields = groups.flatMap(group => group.fields);
  assert.deepEqual(new Set(fields.map(field => field.definition.type)), new Set(Object.keys(sample)));
  const catalog = processFields(state, funnel.id);
  for (const key of Object.keys(sample) as FieldType[]) {
    const field = fields.find(item => item.definition.type === key && (
      key === 'masked' ? item.definition.id === demoFieldId('passportNumber')
        : key === 'enum' ? item.definition.id === resultField : true
    ))!.definition;
    setField(state, lead.id, field.id, sample[key]);
    const processField = catalog.find(item => item.definition?.id === field.id)!;
    assert.deepEqual(readField(state, lead, processField.value), sample[key]);
    assert.deepEqual(readField(reload(state), lead, field.id), sample[key]);
  }
  const skills = demoFieldId('skills');
  setField(state, lead.id, skills, ['Аналитика', 'Документооборот']);
  configureField(state, funnel.id, resultField, funnel.startStageId, true);
  assert.equal(candidateCardFields(state, lead).flatMap(group => group.fields).find(field => field.definition.id === resultField)?.required, true);
  applyLeadAction(state, { kind: 'archive', ids: [lead.id], value: 'Тест', comment: '' });
  funnel.templateId = 'kk-1';
  const restored = reload(state);
  const archived = candidateCardFields(restored, restored.leads[lead.id]);
  assert.equal(archived[2].title, 'Паспорт');
  assert.deepEqual(archived.flatMap(group => group.fields).find(field => field.definition.id === skills)?.value, ['Аналитика', 'Документооборот']);
});

test('активация двух партий по 60 лидов возобновляет ожидание после загрузки и проводит все рабочие события', t => {
  let state = createSeed();
  const allFunnels = [newFunnel(state), newFunnel(state)];
  const baseline = structuredClone(state);
  for (const funnel of allFunnels) {
    const target = { id: funnel.id + ':checked', title: 'Проверен', order: 1 };
    funnel.stages.push(target);
    funnel.graph = createStageGraph(funnel.stages);
    publishAutomation(state, funnel.id, chain(
      ['lead-created', {}], ['assign-owner', { owner }], ['wait', { durationSeconds: 5 }],
      ['set-field', { field: resultField, typedValue: 'Проверен' }], ['stage-transition', { stageId: target.id }], ['end', {}],
    ), null);
    publishAutomation(state, funnel.id, chain(
      ['field-changed', { field: resultField }],
      ['task', { subject: 'Проверить документы', message: 'Документы готовы', owner, creator: owner, waitForTask: false }],
      ['end', {}],
    ), null);
    publishAutomation(state, funnel.id, chain(
      ['stage-changed', { fromStageId: funnel.startStageId, stageId: target.id }],
      ['notify', { subject: 'Кандидат проверен', message: `{{${resultField}}}`, recipient: owner }], ['end', {}],
    ), null);
  }
  reconcileAutomations(baseline, state);
  assert.equal(Object.keys(state.runs!).length, 0);

  const openedAt = Date.now();
  let clock = openedAt;
  t.mock.method(Date, 'now', () => clock);
  const beforeActivation = structuredClone(state);
  for (const funnel of allFunnels) changeFunnelStatus(funnel, 'active');
  reconcileAutomations(beforeActivation, state);
  const activatedRuns = Object.values(state.runs!);
  assert.equal(activatedRuns.length, 120);
  assert.ok(activatedRuns.every(run => run.simulation.pending[0]?.due === openedAt + 5000));
  const packed = packWorkspace(state);
  assert.ok('automationSchemes' in packed);
  if ('automationSchemes' in packed) assert.equal(packed.automationSchemes.length, 2);
  assert.ok(JSON.stringify(packed).length < JSON.stringify({ ...state, events: packed.events }).length);
  state = reload(state);
  clock += 4999;
  reconcileAutomations(state, state, false);
  assert.ok(Object.values(state.runs!).every(run => run.simulation.status === 'waiting'));
  clock++;
  reconcileAutomations(state, state, false);
  assert.equal(Object.keys(state.runs!).length, 360);
  assert.equal(Object.keys(state.tasks!).length, 120);
  assert.equal(Object.keys(state.notifications!).length, 120);
  for (const funnel of allFunnels) for (const lead of cohort(state, funnel.id)) {
    assert.equal(lead.owner, owner);
    assert.equal(lead.stageId, funnel.stages[1].id);
    assert.equal(readField(state, lead, resultField), 'Проверен');
    assert.equal(lead.automationOnActivation, undefined);
  }
  assert.ok(Object.values(state.runs!).every(run => run.simulation.status === 'completed'));
  assert.ok(activatedRuns.every(run => unpackRun(state.runs![run.id]).status === 'completed'));
  state = reload(state);
  reconcileAutomations(state, state, false);
  assert.equal(Object.keys(state.runs!).length, 360);
  assert.equal(Object.keys(state.tasks!).length, 120);
  assert.equal(Object.keys(state.notifications!).length, 120);
});

test('ожидание до даты сохраняет секунды, а старое ожидание использует минуты', () => {
  const at = '2026-11-23T12:00:00.000Z';
  const lead = { id: '1', name: 'Демо', stageId: 'new', fields: {}, tasks: [], notifications: [] };
  for (const config of [
    { waitMode: 'date', scheduledAt: '2026-11-23T12:00:05.000Z' },
    { waitMode: 'duration', minutes: 1 },
  ] as const) {
    const process = chain(['start', {}], ['wait', config], ['end', {}]);
    const run = stepSimulation(stepSimulation(startSimulation(process, lead, { kind: 'lead-created', field: '', at }, ['new'])));
    assert.equal(run.pending[0].due! - Date.parse(at), config.waitMode === 'date' ? 5000 : 60000);
  }
});

test('готовый найм показывает заполненные примеры на каждом рабочем этапе без массовых запусков', () => {
  const state = createSeed();
  const unrelated = newFunnel(state);
  ensureOfficeHiring(state);
  const funnel = state.funnels.find(item => item.id === OFFICE_HIRING_ID)!;
  assert.equal(funnel.draft, false);
  assert.equal(funnel.automations?.length, 5);
  assert.ok(funnel.automations?.every(process => process.published));
  assert.equal(funnel.title, 'Найм специалиста');
  assert.equal(funnel.finalStageId, funnel.id + ':offer');
  assert.deepEqual(funnel.stages.map(stage => stage.title), [
    'Новый отклик', 'Скрининг HR', 'Назначение интервью', 'Собеседование', 'Согласование условий', 'Оффер', 'Отказ', 'Архив',
  ]);
  assert.ok(funnel.automations?.every(rule => rule.nodes[0].kind === 'lead' && rule.nodes[0].config.activation));
  const libraryKinds = new Set(nodeLibrary.flatMap(category => category.kinds));
  for (const rule of funnel.automations ?? []) {
    assert.equal(rule.sourceStageId, undefined);
    for (const node of rule.nodes) {
      assert.ok(libraryKinds.has(node.kind), node.title);
      if (node.kind === 'lead') {
        assert.equal(node.config.groups?.length, 1);
        assert.equal(node.config.groups[0].condition, undefined);
      }
    }
  }
  const intake = funnel.automations?.[0];
  assert.ok(intake?.nodes.some(node => node.kind === 'wait' && node.config.waitMode === 'condition'));
  const decision = intake?.nodes.find(node => node.title === 'Подходит?');
  assert.equal(decision?.kind, 'condition');
  assert.deepEqual(intake?.edges.filter(edge => edge.source === decision!.id).map(edge => edge.branch), ['true', 'false']);
  assert.equal(funnel.automations?.[0].nodes[0].config.groups?.[0].actions.length, 3);
  const leads = cohort(state, funnel.id);
  assert.ok(leads.length >= 40 && leads.length <= 60);
  for (const stage of funnel.stages.filter(stage => !stage.archiveStage)) assert.ok(leads.some(lead => lead.stageId === stage.id), stage.title);
  const archive = funnel.stages.find(stage => stage.archiveStage);
  assert.ok(archive);
  assert.ok(funnel.graph?.nodes.some(node => node.stageId === archive.id));
  assert.ok(funnel.graph?.edges.every(edge => edge.source !== archive.id && edge.target !== archive.id));
  assert.ok(cohort(state, unrelated.id).every(lead => lead.automationOnActivation));
  assert.deepEqual(Object.values(state.runs ?? {}), []);
  assert.deepEqual(Object.values(state.tasks ?? {}), []);
  assert.deepEqual(Object.values(state.notifications ?? {}), []);
  assert.ok(leads.every(lead => !lead.automationOnActivation && readField(state, lead, demoFieldId('experienceSummary'))));
  assert.ok(leads.filter(lead => lead.stageId.endsWith(':closed')).every(lead =>
    typeof readField(state, lead, `${funnel.id}:field:close-reason`) === 'string'));
  assertInvariants(state);

  const restored = reload(state);
  restored.funnels.find(item => item.id === funnel.id)!.title = 'Мой найм';
  const before = structuredClone(restored);
  ensureOfficeHiring(restored);
  assert.deepEqual(restored, before);
});

test('назначение интервью, решения Да / Нет и оба варианта согласования отрабатывают в сохранённом этапе', () => {
  let state = createSeed();
  ensureOfficeHiring(state);
  const stage = (name: string) => OFFICE_HIRING_ID + ':' + name;
  const field = (name: string) => stage('field:' + name);
  const sample = cohort(state, OFFICE_HIRING_ID);
  const schedule = sample.find(lead => lead.stageId === stage('schedule'))!;
  const terms = sample.find(lead => lead.stageId === stage('terms'))!;
  const interview = sample.find(lead => lead.stageId === stage('interview'))!;
  function write(id: number, key: string, value: unknown) {
    const before = structuredClone(state);
    setField(state, id, key, value);
    reconcileAutomations(before, state);
  }

  write(schedule.id, demoFieldId('interviewAt'), '');
  assert.equal(schedule.stageId, stage('schedule'));
  write(schedule.id, demoFieldId('interviewAt'), '2026-11-23T13:15:00.000Z');
  assert.equal(schedule.stageId, stage('interview'));
  assert.equal(schedule.owner, 'Дмитрий Волков');
  assert.equal(readField(state, schedule, field('outcome')), 'Интервью назначено');
  write(schedule.id, field('interview'), null);
  assert.equal(schedule.stageId, stage('interview'));
  write(schedule.id, field('interview'), false);
  assert.equal(schedule.stageId, stage('closed'));
  assert.equal(schedule.rejectionReason, 'Не прошёл собеседование');
  assert.ok(state.events.some(event => event.attemptId === 'participation-' + schedule.id && event.type === 'stage' && event.text === schedule.rejectionReason));

  write(interview.id, field('interview'), true);
  assert.equal(interview.stageId, stage('terms'));
  assert.equal(readField(state, interview, field('outcome')), 'Интервью пройдено');
  write(interview.id, field('interview'), false);
  assert.equal(interview.stageId, stage('terms'));
  write(interview.id, field('terms'), 'review');
  assert.equal(interview.stageId, stage('terms'));
  state = reload(state);
  for (const [id, status] of [[interview.id, 'agreed'], [terms.id, 'exception']] as const) {
    write(id, field('terms'), status);
    write(id, field('terms'), status);
    assert.equal(state.leads[id].stageId, stage('offer'));
    assert.equal(readField(state, state.leads[id], field('outcome')), 'Условия согласованы');
    assert.equal(Object.values(state.notifications!).filter(item => item.leadId === id && item.title === 'Можно подготовить оффер').length, 1);
  }
});

test('первичная проверка ждёт обе задачи и сохранённое решение HR, затем завершает обе развилки', () => {
  const state = createSeed();
  ensureOfficeHiring(state);
  const candidates = ['yes', 'no'].map(suffix => createHiringLead(state, suffix));
  for (const [index, candidate] of candidates.entries()) {
    assert.equal(candidate.stageId, OFFICE_HIRING_ID + ':screening');
    assert.equal(candidate.owner, owner);
    assert.equal(Object.values(state.notifications!).filter(item => item.leadId === candidate.id && item.title === 'Новый отклик' && !item.read).length, 1);
    const tasks = Object.values(state.tasks!).filter(task => task.leadId === candidate.id && task.status === 'open');
    assert.deepEqual(tasks.map(task => task.title).sort(), ['Проверить документы', 'Проверить резюме']);
    const run = Object.values(state.runs!).find(run => run.leadId === candidate.id && run.automationId.endsWith(':intake'))!;
    let before = structuredClone(state);
    const approved = index === 0;
    if (approved) setField(state, candidate.id, OFFICE_HIRING_ID + ':field:screening', true);
    completeTask(state, tasks[index].id);
    reconcileAutomations(before, state);
    assert.equal(candidate.stageId, `${OFFICE_HIRING_ID}:screening`);
    assert.equal(run.simulation.status, 'waiting');
    before = structuredClone(state);
    completeTask(state, tasks[1 - index].id);
    reconcileAutomations(before, state);
    if (!approved) {
      assert.equal(candidate.stageId, OFFICE_HIRING_ID + ':screening');
      assert.equal(run.simulation.status, 'waiting');
      before = structuredClone(state);
      setField(state, candidate.id, OFFICE_HIRING_ID + ':field:screening', false);
      reconcileAutomations(before, state);
    }
    assert.equal(candidate.stageId, OFFICE_HIRING_ID + (approved ? ':schedule' : ':closed'));
    assert.equal(run.simulation.status, 'completed');
    assert.ok(Object.values(state.notifications!).some(item => item.leadId === candidate.id
      && item.title === (approved ? 'Кандидат прошёл скрининг' : 'Кандидат не прошёл скрининг')));
    if (approved) {
      before = structuredClone(state);
      setField(state, candidate.id, demoFieldId('interviewAt'), '2026-11-23T13:15:00.000Z');
      reconcileAutomations(before, state);
      assert.equal(candidate.stageId, `${OFFICE_HIRING_ID}:interview`);
      assert.equal(readField(state, candidate, `${OFFICE_HIRING_ID}:field:outcome`), 'Интервью назначено');
    }
  }
});

test('обновление демо убирает старые массовые уведомления и сохраняет лидов в работе', () => {
  let state = createSeed();
  ensureOfficeHiring(state);
  const candidates = cohort(state, OFFICE_HIRING_ID).slice(0, 4);
  const before = structuredClone(state);
  for (const lead of candidates) {
    delete before.leads[lead.id];
    lead.stageId = OFFICE_HIRING_ID + ':application';
    lead.owner = 'Анна Смирнова';
    lead.values = {};
  }
  reconcileAutomations(before, state);
  const [inCheck, edited, untouched] = candidates;
  const task = Object.values(state.tasks!).find(task => task.leadId === inCheck.id)!;
  completeTask(state, task.id);
  setField(state, edited.id, demoFieldId('reviewComment'), 'Моя заметка по резюме');
  const manual = createHiringLead(state, 'manual');
  const toKeep = [inCheck.id, edited.id, manual.id];
  const notifications = Object.values(state.notifications!).filter(item => toKeep.includes(item.leadId));
  assert.equal(notifications.length, toKeep.length);
  const taskCount = Object.values(state.tasks!).filter(item => toKeep.includes(item.leadId)).length;
  const ids = cohort(state, OFFICE_HIRING_ID).map(lead => lead.id);
  delete state.legacy['office-hiring-quiet-demo'];
  state = reload(state);
  ensureOfficeHiring(state);

  assert.deepEqual(cohort(state, OFFICE_HIRING_ID).map(lead => lead.id), ids);
  assert.ok(Object.values(state.runs!).some(run => run.leadId === untouched.id && run.simulation.status === 'stopped'));
  assert.ok(Object.values(state.runs!).filter(run => toKeep.includes(run.leadId)).every(run => run.simulation.status === 'waiting'));
  assert.deepEqual(Object.values(state.notifications!), notifications);
  assert.equal(Object.values(state.tasks!).length, taskCount);
  assert.equal(state.tasks![task.id].status, 'completed');
  assert.equal(readField(state, state.leads[edited.id], demoFieldId('reviewComment')), 'Моя заметка по резюме');
  assert.equal(state.leads[manual.id].stageId, OFFICE_HIRING_ID + ':screening');
  assertInvariants(state);
  const after = structuredClone(state);
  ensureOfficeHiring(state);
  assert.deepEqual(state, after);
});

test('отказ требует причину и сохраняет её и для ручного перехода, и для действия', () => {
  const state = createSeed();
  ensureOfficeHiring(state);
  const funnel = state.funnels.find(item => item.id === OFFICE_HIRING_ID)!;
  const target = funnel.stages.find(stage => stage.rejectionStage)!;
  const lead = cohort(state, funnel.id).find(item => item.stageId.endsWith(':screening'))!;
  const previous = lead.stageId;
  const rejected = applyLeadAction(state, { kind: 'stage', ids: [lead.id], value: target.id, comment: '  ' });
  assert.match(rejected.failures[0], /Укажите причину отказа/);
  assert.equal(lead.stageId, previous);
  const result = applyLeadAction(state, { kind: 'stage', ids: [lead.id], value: target.id, comment: 'Не совпали ожидания по графику' });
  assert.deepEqual(result.done, [lead.id]);
  assert.equal(lead.rejectionReason, 'Не совпали ожидания по графику');
  assert.ok(cohort(state, funnel.id).some(item => item.stageId === target.id && item.rejectionReason === 'Не прошёл первичную проверку'));

  const unconfigured = chain(['lead-created', {}], ['stage-transition', { stageId: target.id }], ['end', {}]);
  assert.throws(() => publishAutomation(state, funnel.id, unconfigured, null), /причину отказа/);
});

test('смена шаблона сохраняет общие поля и архивный снимок и проверяет опубликованные правила и активные запуски', () => {
  const state = createSeed();
  const funnel = newFunnel(state);
  const lead = cohort(state, funnel.id)[0];
  const primary = funnel.templateId;
  const alternative = funnelTemplates(state, funnel.programId).find(card => card.id.endsWith(':screening'))!;
  const passport = demoFieldId('passportDate');
  configureField(state, funnel.id, demoFieldId('contactTime'), funnel.startStageId, true);
  lead.snapshot = snapshotLead(state, lead);
  const previous = structuredClone(state.candidates[lead.candidateId].values);
  const waiting = chain(['lead-created', {}], ['wait-field', { field: passport, fieldWaitMode: 'changed' }], ['end', {}]);
  const published = publishAutomation(state, funnel.id, waiting, null);
  assert.throws(() => setFunnelTemplate(state, funnel.id, alternative.id), new RegExp(published.name));
  const before = structuredClone(state);
  changeFunnelStatus(funnel, 'active');
  reconcileAutomations(before, state);
  assert.ok(Object.values(state.runs!).some(run => run.automationId === waiting.id && run.simulation.status === 'waiting'));
  funnel.automations = [];
  assert.throws(() => setFunnelTemplate(state, funnel.id, alternative.id), new RegExp(published.name));
  state.runs = {};
  setFunnelTemplate(state, funnel.id, alternative.id);
  assert.equal(funnel.templateId, alternative.id);
  assert.ok(!processFields(state, funnel.id).some(field => field.value === passport));
  assert.deepEqual(state.candidates[lead.candidateId].values, previous);
  assert.ok(lead.snapshot.groups?.some(group => group.fieldIds.includes(passport)));
  assert.equal(funnel.bindings.find(binding => binding.fieldId === demoFieldId('contactTime'))?.required, true);
  setFunnelTemplate(state, funnel.id, primary);
  assert.ok(processFields(state, funnel.id).some(field => field.value === passport));
  assert.deepEqual(state.candidates[lead.candidateId].values, previous);
});

test('поля можно заполнять с первого этапа, а обязательность применяется при ручных и автоматических переходах', () => {
  let state = createSeed();
  const funnel = newFunnel(state, mass, 0);
  const lead = cohort(state, funnel.id)[0];
  const review = { id: funnel.id + ':review', title: 'Проверка', order: 1 };
  const finish = { id: funnel.id + ':finish', title: 'Финал', order: 2 };
  funnel.stages.push(review, finish);
  funnel.graph = createStageGraph(funnel.stages);
  const field = demoFieldId('profileUrl');
  const inCard = () => candidateCardFields(state, state.leads[lead.id]).flatMap(group => group.fields)
    .find(item => item.definition.id === field);
  configureField(state, funnel.id, field, review.id, false);
  setFieldRequirement(state, funnel.id, field, review.id);
  assert.equal(inCard()?.required, false);
  assert.equal(inCard()?.readOnly, false);
  setField(state, lead.id, field, 'https://example.test/early');
  assert.equal(inCard()?.value, 'https://example.test/early');
  setField(state, lead.id, field, '');
  assert.equal(transitionError(state, lead, review.id), null);

  const rule = chain(['stage-changed', { stageId: review.id }], ['stage-transition', { stageId: finish.id }], ['end', {}]);
  rule.entryNodeId = rule.nodes[0].id;
  publishAutomation(state, funnel.id, rule, null);
  const beforeActivation = structuredClone(state);
  changeFunnelStatus(funnel, 'active');
  reconcileAutomations(beforeActivation, state);
  state = reload(state);
  const before = structuredClone(state);
  const moved = applyLeadAction(state, { kind: 'stage', ids: [lead.id], value: review.id, comment: '' });
  assert.deepEqual(moved.done, [lead.id]);
  reconcileAutomations(before, state);
  assert.equal(state.leads[lead.id].stageId, review.id);
  assert.equal(inCard()?.required, true);
  const run = Object.values(state.runs!).find(item => item.leadId === lead.id && item.automationId === rule.id)!;
  assert.equal(run.simulation.status, 'error');
  assert.match(run.simulation.log.at(-1)!.message, /заполнить поля/i);
  assert.match(transitionError(state, state.leads[lead.id], finish.id)!, /обязательные поля/);

  setField(state, lead.id, field, 'https://example.test');
  assert.equal(transitionError(state, state.leads[lead.id], finish.id), null);
  setFieldRequirement(state, funnel.id, field, null);
  assert.equal(inCard()?.required, false);
});

test('сброс матрицы сохраняет архивный снимок, а копия воронки использует свои ID этапов', () => {
  const state = createSeed();
  const funnel = newFunnel(state, mass, 0);
  const lead = cohort(state, funnel.id)[0];
  const later = { id: funnel.id + ':later', title: 'Проверка', order: 1 };
  funnel.stages.push(later);
  funnel.graph = createStageGraph(funnel.stages);
  const field = demoFieldId('profileUrl');
  const legacy = demoFieldId('contactTime');
  configureField(state, funnel.id, legacy, later.id, true);
  setFieldRequirement(state, funnel.id, field, later.id);
  lead.stageId = later.id;
  applyLeadAction(state, { kind: 'archive', ids: [lead.id], value: 'Тест', comment: '' });

  duplicateFunnel(state, funnel.id);
  const copy = state.funnels.at(-1)!;
  for (const id of [field, legacy]) {
    const binding = copy.bindings.find(item => item.fieldId === id)!;
    assert.equal(fieldRequirementStart(binding), copy.stages[1].id);
  }
  resetFieldRequirements(state, funnel.id);
  const restored = reload(state);
  const saved = restored.funnels.find(item => item.id === funnel.id)!;
  assert.equal(saved.bindings.find(binding => binding.fieldId === legacy)?.fromStageId, later.id);
  assert.ok(saved.bindings.every(binding => !binding.required && binding.requiredFromStageId === undefined));
  const archived = candidateCardFields(restored, restored.leads[lead.id]).flatMap(group => group.fields);
  for (const id of [field, legacy]) assert.equal(archived.find(item => item.definition.id === id)?.required, true);
});

test('ранняя демосхема с финалом «Вышел на работу» обновляется без потери лидов', () => {
  const state = createSeed();
  ensureOfficeHiring(state);
  const funnel = state.funnels.find(item => item.id === OFFICE_HIRING_ID)!;
  const id = (key: string) => OFFICE_HIRING_ID + ':' + key;
  const lead = createHiringLead(state, 'migration');
  funnel.stages = [
    ['application', 'Новый отклик'], ['screening', 'Скрининг HR'], ['interview', 'Собеседование'],
    ['offer', 'Оффер'], ['onboarding', 'Подготовка к выходу'], ['hired', 'Вышел на работу'], ['closed', 'Отказ'],
  ].map(([key, title], order) => ({ id: id(key), title, order }));
  funnel.finalStageId = id('hired');
  funnel.graph = createStageGraph(funnel.stages, [
    ['application', 'screening'], ['screening', 'interview'], ['interview', 'offer'], ['offer', 'onboarding'],
    ['onboarding', 'hired'], ['screening', 'closed'], ['interview', 'closed'], ['offer', 'closed'], ['onboarding', 'closed'],
  ].map(([from, to]) => [id(from), id(to)]));
  funnel.automations = funnel.automations?.filter(rule => rule.id === id('intake'));
  const leads = cohort(state, funnel.id);
  const leadIds = leads.map(lead => lead.id);
  lead.stageId = id('hired');
  const values = structuredClone(lead.values);
  const events = state.events.map(event => event.id);
  const custom = structuredClone(state);
  custom.funnels.find(item => item.id === funnel.id)!.graph!.edges[0].title = 'Мой переход';
  ensureOfficeHiring(custom);
  assert.equal(custom.funnels.find(item => item.id === funnel.id)?.finalStageId, id('hired'));

  ensureOfficeHiring(state);
  assert.equal(funnel.finalStageId, id('offer'));
  assert.equal(funnel.stages.find(stage => stage.id === id('closed'))?.rejectionStage, true);
  assert.equal(funnel.stages.find(stage => stage.id === id('archive'))?.archiveStage, true);
  assert.equal(lead.stageId, id('offer'));
  assert.deepEqual(lead.values, values);
  assert.deepEqual(cohort(state, funnel.id).map(lead => lead.id), leadIds);
  assert.ok(events.every(id => state.events.some(event => event.id === id)));
  assert.ok(Object.values(state.runs!).some(run => run.leadId === lead.id && run.simulation.status === 'stopped'));
  assert.equal(funnel.automations?.length, 5);
  const updated = structuredClone(state);
  ensureOfficeHiring(state);
  assert.deepEqual(state, updated);
});
