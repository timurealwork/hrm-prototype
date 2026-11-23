import { configureField, setField } from '../hrm/commands.ts';
import { createCustomField } from '../hrm/custom-fields.ts';
import { demoFieldId, ensureDemoCandidateTemplate, populateFunnel } from '../hrm/demo-funnels.ts';
import { changeFunnelStatus } from '../hrm/funnels.ts';
import type { FunnelConfig, HrmState, LeadRecord } from '../hrm/model.ts';
import { createStageGraph } from '../hrm/stage-transitions.ts';
import { completeTask, reconcileAutomations } from './live.ts';
import { createNode, type ActionConfig, type Automation, type AutomationNode, type ConditionGroup, type NodeActivation, type Operator } from './model.ts';
import { publishAutomation } from './storage.ts';

export const OFFICE_HIRING_ID = 'demo-customer-support-hiring';
const programId = 'demo-office-recruiting';
const recruiter = 'Борис Ромашов';
const hiringManager = 'Дмитрий Волков';
const hrCoordinator = 'Мария Соколова';

const stageKeys = ['application', 'screening', 'schedule', 'interview', 'offer', 'onboarding', 'ready', 'hired', 'closed'] as const;
type Stage = typeof stageKeys[number];
const stageId = (key: Stage | 'archive') => `${OFFICE_HIRING_ID}:${key}`;
const fieldId = (key: string) => `${OFFICE_HIRING_ID}:field:${key}`;
const interviewDate = demoFieldId('interviewAt');
const documentStatus = demoFieldId('documentStatus');
const startDate = fieldId('start-date');
const closeReason = fieldId('close-reason');
const screeningDecision = fieldId('screening');
const interviewDecision = fieldId('interview');
const offerDecision = fieldId('offer');
const startDecision = fieldId('onboarding');
const documentsDecision = fieldId('documents');
const outcome = fieldId('outcome');
const originalLayout = [[1, 1], [8, 1], [15, 1], [15, 6], [8, 6], [1, 6], [8, 11]];
const readableLayout = [[1, 3], [6, 3], [11, 0], [16, 3], [21, 3], [26, 3], [31, 0], [36, 3], [39, 11]];
const archiveStage = { id: stageId('archive'), title: 'Архив', order: stageKeys.length, color: 'warning', archiveStage: true };
const archiveInstalled = 'office-hiring-archive-v1';

function arrangeHiringGraph(graph: NonNullable<FunnelConfig['graph']>) {
  graph.viewport = { x: 320, y: 140, zoom: 0.58 };
  for (const node of graph.nodes) {
    const index = stageKeys.findIndex(key => stageId(key) === node.stageId);
    if (index >= 0) [node.x, node.y] = readableLayout[index];
    if (node.stageId === archiveStage.id) Object.assign(node, { x: 4, y: 11 });
  }
  let lowerLane = 0;
  for (const edge of graph.edges) {
    if (edge.target !== stageId('closed')) continue;
    edge.lowerLane = lowerLane++;
  }
}

function hiringStages() {
  const titles = ['Новый отклик', 'Скрининг HR', 'Назначение интервью', 'Собеседование', 'Оффер', 'Подготовка к выходу', 'Готов к выходу', 'Вышел на работу', 'Отказ'];
  const colors = ['info', 'brand', 'warning', 'warning', 'info', 'brand', 'positive', 'positive', 'danger'];
  const stages = [...stageKeys.map((key, order) => ({ id: stageId(key), title: titles[order], order, color: colors[order], rejectionStage: key === 'closed' || undefined })), { ...archiveStage }];
  const routes: [Stage, Stage][] = [
    ['application', 'screening'], ['screening', 'schedule'], ['schedule', 'interview'], ['interview', 'offer'],
    ['offer', 'onboarding'], ['onboarding', 'ready'], ['ready', 'hired'],
    ['screening', 'closed'], ['interview', 'closed'], ['offer', 'closed'], ['ready', 'closed'],
  ];
  const graph = createStageGraph(stages, routes.map(([from, to]) => [stageId(from), stageId(to)]));
  arrangeHiringGraph(graph);
  return { stages, graph };
}

function createFunnel(state: HrmState): FunnelConfig {
  const template = ensureDemoCandidateTemplate(state, programId);
  const date = new Date().toISOString();
  return {
    id: OFFICE_HIRING_ID, programId, templateId: template.id, title: 'Найм специалиста поддержки',
    description: 'Подбор в команду клиентской поддержки. На каждом этапе откройте задачу в карточке кандидата, выполните её и заполните решение HR.',
    draft: true, startStageId: stageId('application'), finalStageId: stageId('hired'),
    ...hiringStages(), bindings: [], createdAt: date, updatedAt: date,
  };
}

function rule(id: string, name: string) {
  const process: Automation = { id: `${OFFICE_HIRING_ID}:${id}`, name, version: 1, nodes: [], edges: [], viewport: { x: 0, y: 16, zoom: 0.9 } };
  function node(kind: AutomationNode['kind'], title: string, config: AutomationNode['config'] = {}, x = 660, y = 60 + process.nodes.length * 132) {
    const block = createNode(kind, { x, y });
    block.id = `${process.id}:node-${process.nodes.length + 1}`;
    block.title = title;
    block.config = { ...block.config, ...config };
    process.nodes.push(block);
    return block;
  }
  function connect(source: AutomationNode, target: AutomationNode, branch = 'next', targetPort?: string) {
    process.edges.push({ id: `${source.id}:${branch}:${target.id}`, source: source.id, target: target.id, branch, targetPort, title: '' });
  }
  function sequence(...nodes: AutomationNode[]) {
    for (let index = 1; index < nodes.length; index++) connect(nodes[index - 1], nodes[index]);
  }
  return { process, node, connect, sequence };
}

function condition(field: string, operator: Operator, value = ''): ConditionGroup {
  return { id: `check:${field}:${operator}`, type: 'group', mode: 'and',
    children: [{ id: `value:${field}:${operator}`, type: 'rule', field, operator, value }] };
}

function intakeRule() {
  const { process, node, sequence, connect } = rule('intake', 'Новый отклик и проверка кандидата');
  const start = node('lead-created', 'Создан лид', {}, 360, 330);
  const owner = node('assign-owner', 'Назначить ответственного HR', { owner: recruiter }, 620, 330);
  const notify = (title: string, message: string, x: number, y: number) =>
    node('notify', title, { subject: title, message, recipient: recruiter }, x, y);
  const assigned = notify('Уведомить ответственного HR', 'Новый отклик от {{name}}. Начните проверку резюме и документов.', 880, 330);
  const screening = node('stage-transition', 'Перевести на скрининг', { stageId: stageId('screening') }, 1140, 330);
  const split = node('parallel-split', 'Запустить две проверки', {}, 1400, 330);
  const branches = [{ id: 'resume', title: 'Резюме' }, { id: 'documents', title: 'Документы' }];
  split.outputs = branches;
  const resume = node('task', 'Проверить резюме', {
    subject: 'Проверить резюме', message: 'Проверьте опыт кандидата {{name}}, навыки общения с клиентами и ожидания по графику.',
    owner: recruiter, creator: recruiter, waitForTask: true, plannedMinutes: 15,
  }, 1680, 155);
  const documents = node('task', 'Проверить документы', {
    subject: 'Проверить документы', message: 'Проверьте, что кандидат {{name}} предоставил документы и согласие для продолжения подбора.',
    owner: recruiter, creator: recruiter, waitForTask: true, plannedMinutes: 15,
  }, 1680, 510);
  const join = node('parallel-join', 'Дождаться обеих проверок', { joinMode: 'and' }, 1950, 330);
  join.inputs = branches;
  split.config.joinId = join.id;
  const wait = node('wait-field', 'Дождаться решения HR', { field: screeningDecision }, 2220, 330);
  const decision = node('condition', 'Подходит?', { condition: condition(screeningDecision, 'eq', 'true') }, 2490, 330);
  const approved = notify('Сообщить о прохождении проверки', 'Кандидат {{name}} подходит. Согласуйте время собеседования.', 2770, 155);
  const interview = node('stage-transition', 'Перевести на назначение интервью', { stageId: stageId('schedule') }, 3050, 155);
  const declined = notify('Уведомление об отказе', 'Кандидат {{name}} не прошёл первичную проверку. Сообщите кандидату об отказе.', 2770, 510);
  const reason = node('set-field', 'Записать причину отказа', { field: closeReason, typedValue: 'Не прошёл первичную проверку' }, 3050, 510);
  const rejection = node('stage-transition', 'Перевести в «Отказ»', { stageId: stageId('closed'), rejectionReason: 'Не прошёл первичную проверку' }, 3330, 510);
  const end = node('end', 'Проверка завершена', {}, 3620, 330);
  sequence(start, owner, assigned, screening, split);
  connect(split, resume, 'resume');
  connect(split, documents, 'documents');
  connect(resume, join, 'next', 'resume');
  connect(documents, join, 'next', 'documents');
  sequence(join, wait, decision);
  connect(decision, approved, 'true');
  connect(decision, declined, 'false');
  sequence(approved, interview, end);
  sequence(declined, reason, rejection, end);
  return process;
}

type ReviewStage = {
  stage: Stage; next: Stage; name: string; owner: string; task: string; instructions: string;
  plannedMinutes: number; decisionField: string; question: string; reason: string;
  prerequisite?: { field: string; title: string };
};

function reviewRule(config: ReviewStage) {
  const { process, node, sequence, connect } = rule(config.stage, config.name);
  const start = node('stage-changed', config.name, { stageId: stageId(config.stage) });
  const owner = node('assign-owner', 'Назначить ответственного за этап', { owner: config.owner });
  const task = node('task', config.task, {
    subject: config.task, message: config.instructions, owner: config.owner, creator: recruiter,
    waitForTask: true, plannedMinutes: config.plannedMinutes,
  });
  sequence(start, owner, task);

  let last = task;
  if (config.prerequisite) {
    const field = node('wait-field', config.prerequisite.title, { field: config.prerequisite.field });
    sequence(last, field);
    last = field;
  }
  if (config.stage === 'offer') {
    const answered = node('condition', 'Есть ответ на оффер?', { condition: condition(config.decisionField, 'filled') });
    const timeout = node('wait', 'Подождать 10 секунд', { waitMode: 'duration', durationSeconds: 10, minutes: undefined });
    const stillWaiting = node('condition', 'Ответ ещё не получен?', { condition: condition(config.decisionField, 'empty') });
    const reminder = node('notify', 'Уточнить ответ на оффер', {
      subject: 'Уточните ответ на оффер', message: 'Кандидат {{name}} пока не ответил на предложение. Свяжитесь с ним и внесите решение в карточку.',
      recipient: recruiter,
    });
    const reply = node('wait-field', 'Дождаться ответа на оффер', { field: config.decisionField });
    sequence(last, answered);
    connect(answered, reply, 'true');
    connect(answered, timeout, 'false');
    sequence(timeout, stillWaiting);
    connect(stillWaiting, reminder, 'true');
    connect(stillWaiting, reply, 'false');
    sequence(reminder, reply);
    last = reply;
  } else {
    const decision = node('wait-field', 'Дождаться решения в карточке', { field: config.decisionField });
    sequence(last, decision);
    last = decision;
  }

  const decision = node('condition', config.question, { condition: condition(config.decisionField, 'eq', 'true') });
  sequence(last, decision);
  const next = node('stage-transition', config.next === 'hired' ? 'Зафиксировать выход' : 'Перевести на следующий этап',
    { stageId: stageId(config.next) }, 435, decision.position.y + 156);
  const reason = node('set-field', 'Зафиксировать причину закрытия',
    { field: closeReason, typedValue: config.reason }, 910, decision.position.y + 156);
  const close = node('stage-transition', 'Закрыть подбор по кандидату', { stageId: stageId('closed'), rejectionReason: config.reason }, 910, decision.position.y + 288);
  const end = node('end', 'Этап завершён', {}, 660, decision.position.y + 420);
  connect(decision, next, 'true');
  connect(decision, reason, 'false');
  sequence(next, end);
  sequence(reason, close, end);
  return process;
}

const reviews: ReviewStage[] = [
  { stage: 'interview', next: 'offer', name: 'Интервью с руководителем', owner: hiringManager,
    task: 'Назначить и провести собеседование', instructions: 'Запишите дату и время встречи с кандидатом {{name}}. Обсудите разбор обращения клиента и внесите итог и решение по офферу в карточку.',
    plannedMinutes: 45, decisionField: interviewDecision, question: 'Согласовать оффер?', reason: 'Не прошёл собеседование',
    prerequisite: { field: interviewDate, title: 'Дождаться даты собеседования' } },
  { stage: 'offer', next: 'onboarding', name: 'Оффер и ответ кандидата', owner: recruiter,
    task: 'Подготовить и отправить оффер', instructions: 'Согласуйте условия, передайте предложение кандидату {{name}} и запишите ответ в поле «Оффер принят?».',
    plannedMinutes: 20, decisionField: offerDecision, question: 'Оффер принят?', reason: 'Кандидат отклонил оффер' },
];

function preparationRule() {
  const { process, node, sequence } = rule('onboarding', 'Подготовка к выходу');
  sequence(
    node('stage-changed', 'Кандидат принял оффер', { stageId: stageId('onboarding') }),
    node('assign-owner', 'Назначить HR-координатора', { owner: hrCoordinator }),
    node('task', 'Проверить документы и согласовать первый день', {
      subject: 'Проверить документы и согласовать первый день', creator: recruiter, owner: hrCoordinator, waitForTask: true,
      message: 'Проверьте документы кандидата {{name}}. Внесите статус документов и согласованную дату выхода в карточку.',
      plannedMinutes: 30,
    }),
    node('end', 'Задача подготовки завершена'),
  );
  return process;
}

type FieldAction = Omit<ActionConfig, 'id'>;
function set(field: string, typedValue: unknown): FieldAction { return { action: 'set-field', field, typedValue }; }
function move(to: Stage, rejectionReason?: string): FieldAction { return { action: 'stage-transition', stageId: stageId(to), rejectionReason }; }
type FieldBranch = [title: string, actions: FieldAction[], condition?: ConditionGroup];

function fieldRule(id: string, name: string, source: Stage, field: string, fieldCondition: NonNullable<NodeActivation['fieldCondition']>, branches: FieldBranch[]) {
  const { process, node, connect } = rule(id, name);
  const groups = branches.map(([title, actions, condition], index) => ({
    id: `${id}:group:${index}`, title, condition, outputId: `${id}:output:${index}`,
    actions: actions.map((action, order) => ({ ...action, id: `${id}:action:${index}:${order}` })),
  }));
  const entry = node('lead', name, { activation: { event: 'field-changed', field, fieldCondition }, groups, fallbackEnabled: false });
  const end = node('end', 'Переход зафиксирован', {}, 990, 150);
  groups.forEach(group => connect(entry, end, group.outputId));
  process.entryNodeId = entry.id;
  process.sourceStageId = stageId(source);
  return process;
}

function hiringRules() {
  return [
    intakeRule(), ...reviews.map(reviewRule), preparationRule(),
    fieldRule('schedule-date', 'Поле заполнено · назначить интервью', 'schedule', interviewDate, { op: 'filled' }, [
      ['Дата назначена', [set(outcome, 'Собеседование назначено'), move('interview')]],
    ]),
    fieldRule('documents-status', 'Одно из · документы к выходу', 'onboarding', documentsDecision,
      { op: 'in', values: ['complete', 'exception'] }, [
        ['Документы проверены', [set(documentStatus, 'Проверен'), set(outcome, 'Готов к выходу'), move('ready')]],
      ]),
    fieldRule('start-decision', 'Да / Нет · результат выхода', 'ready', startDecision, { op: 'changed' }, [
      ['Да · состоялся', [set(outcome, 'Вышел на работу'), move('hired')], condition(startDecision, 'eq', 'true')],
      ['Нет · не состоялся', [set(outcome, 'Не вышел'), set(closeReason, 'Кандидат не вышел на работу'), move('closed', 'Кандидат не вышел на работу')], condition(startDecision, 'eq', 'false')],
    ]),
  ];
}

function configureHiringFields(state: HrmState) {
  function add(id: string, label: string, type: 'boolean' | 'date' | 'text' | 'enum', choices?: { id: string; label: string }[]) {
    if (!state.definitions[id]) createCustomField(state, OFFICE_HIRING_ID, { id, label, type, choices, scope: 'lead', section: 'Решения по найму' });
  }
  add(screeningDecision, 'Кандидат подходит?', 'boolean');
  configureField(state, OFFICE_HIRING_ID, screeningDecision, stageId('screening'), false);
  for (const config of reviews) {
    add(config.decisionField, config.question, 'boolean');
    configureField(state, OFFICE_HIRING_ID, config.decisionField, stageId(config.stage), false);
  }
  add(startDate, 'Согласованная дата выхода', 'date');
  configureField(state, OFFICE_HIRING_ID, startDate, stageId('onboarding'), false);
  add(closeReason, 'Причина закрытия подбора', 'text');
  add(outcome, 'Результат найма', 'text');
  add(startDecision, 'Выход состоялся?', 'boolean');
  configureField(state, OFFICE_HIRING_ID, startDecision, stageId('ready'), false);
  add(documentsDecision, 'Решение по комплекту документов', 'enum', [
    { id: 'complete', label: 'Комплект принят' }, { id: 'exception', label: 'Принят с согласованным исключением' },
    { id: 'missing', label: 'Нужно дополнить' },
  ]);
  configureField(state, OFFICE_HIRING_ID, documentsDecision, stageId('onboarding'), false);
  configureField(state, OFFICE_HIRING_ID, interviewDate, stageId('schedule'), false);
}

function addExamplesAtDifferentStages(state: HrmState, leads: LeadRecord[]) {
  function resolve(ids: readonly number[], field: string, declined: number, prerequisite?: [string, string]) {
    const before = structuredClone(state);
    for (const index of ids) {
      const lead = leads[index];
      const tasks = Object.values(state.tasks ?? {}).filter(item => item.leadId === lead.id && item.status === 'open');
      if (!tasks.length) throw new Error('Не найдены задачи текущего этапа демоподбора.');
      if (prerequisite) setField(state, lead.id, ...prerequisite);
      setField(state, lead.id, field, index !== declined);
      for (const task of tasks) completeTask(state, task.id);
    }
    reconcileAutomations(before, state);
  }
  const now = new Date();
  resolve([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], screeningDecision, 8);
  const beforeScheduling = structuredClone(state);
  for (const lead of leads.slice(0, 8)) setField(state, lead.id, interviewDate, now.toISOString());
  reconcileAutomations(beforeScheduling, state);
  resolve([0, 1, 2, 3, 4, 5, 6], interviewDecision, 6, [interviewDate, now.toISOString()]);
  resolve([0, 1, 2, 3, 4], offerDecision, 4);
  const beforeDocuments = structuredClone(state);
  for (const [index, lead] of leads.slice(0, 3).entries()) {
    setField(state, lead.id, startDate, now.toISOString().slice(0, 10));
    const task = Object.values(state.tasks ?? {}).find(item => item.leadId === lead.id && item.status === 'open');
    if (task) completeTask(state, task.id);
    setField(state, lead.id, documentsDecision, index === 1 ? 'exception' : 'complete');
  }
  reconcileAutomations(beforeDocuments, state);
  const beforeStart = structuredClone(state);
  setField(state, leads[0].id, startDecision, true);
  setField(state, leads[1].id, startDecision, false);
  reconcileAutomations(beforeStart, state);
}

/** Installs the example once and drives its mock candidates through the same published rules as HR. */
export function ensureOfficeHiring(state: HrmState) {
  const existing = state.funnels.find(funnel => funnel.id === OFFICE_HIRING_ID);
  if (existing) {
    const graph = existing.graph;
    const legacyIntake = existing.automations?.find(process => process.id === `${OFFICE_HIRING_ID}:intake`);
    const legacyScreen = existing.automations?.find(process => process.id === `${OFFICE_HIRING_ID}:screening`);
    const legacyStages = stageKeys.filter(key => key !== 'schedule' && key !== 'ready');
    if (legacyIntake && graph?.nodes.length === originalLayout.length && legacyStages.every((key, index) =>
      graph.nodes.some(node => node.stageId === stageId(key) && node.x === originalLayout[index][0] && node.y === originalLayout[index][1]))) {
      const updated = hiringStages();
      for (const stage of updated.stages) {
        const previous = existing.stages.find(item => item.id === stage.id);
        if (previous) Object.assign(stage, { ...previous, order: stage.order, title: previous.title === 'Подбор закрыт' ? 'Отказ' : previous.title });
      }
      for (const run of Object.values(state.runs ?? {}).filter(item => item.funnelId === existing.id && item.simulation.status === 'waiting')) {
        const from = state.leads[run.leadId]?.stageId;
        for (const node of run.simulation.process.nodes) {
          const target = node.config.stageId;
          const old = graph.edges.find(edge => edge.source === from && edge.target === target);
          if (old && !updated.graph.edges.some(edge => edge.source === from && edge.target === target)) updated.graph.edges.push(old);
        }
      }
      Object.assign(existing, updated);
      configureHiringFields(state);
      for (const rule of hiringRules()) {
        const previous = existing.automations?.find(item => item.id === rule.id);
        publishAutomation(state, existing.id, rule, previous ? JSON.stringify(previous) : null);
      }
      if (legacyScreen) existing.automations = existing.automations?.filter(process => process.id !== legacyScreen.id);
      const field = state.definitions[screeningDecision];
      if (field?.label === 'Пригласить на собеседование?') field.label = 'Кандидат подходит?';
    }
    if (!state.legacy[archiveInstalled] && existing.graph && existing.stages.some(stage => stage.id === stageId('ready'))
      && !existing.stages.some(stage => stage.archiveStage)) {
      existing.stages.push({ ...archiveStage, order: existing.stages.length });
      existing.graph.nodes.push({ id: archiveStage.id, stageId: archiveStage.id, kind: 'stage', x: 4, y: 11 });
    }
    if (existing.stages.some(stage => stage.id === stageId('ready'))) state.legacy[archiveInstalled] = true;
    const rejection = existing.stages.find(stage => stage.id === stageId('closed'));
    if (rejection && !rejection.rejectionStage && existing.stages.some(stage => stage.id === stageId('ready'))
      && !state.legacy['office-hiring-refusal-v1']) {
      rejection.rejectionStage = true;
      for (const rule of hiringRules()) {
        const previous = existing.automations?.find(item => item.id === rule.id);
        if (previous) publishAutomation(state, existing.id, rule, JSON.stringify(previous));
      }
      state.legacy['office-hiring-refusal-v1'] = true;
    }
    return;
  }
  const funnel = createFunnel(state);
  state.funnels.push(funnel);
  configureHiringFields(state);
  for (const process of hiringRules()) publishAutomation(state, funnel.id, process, null);
  populateFunnel(state, funnel);
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === funnel.id);

  // Run the fixture with its own cohort. Existing runs and timers remain in the workspace scheduler.
  const execution: HrmState = {
    ...state, leads: Object.fromEntries(leads.map(lead => [lead.id, lead])),
    candidates: Object.fromEntries(leads.map(lead => [lead.candidateId, state.candidates[lead.candidateId]])),
    events: [], runs: {}, tasks: {}, notifications: {},
  };
  const before = { ...execution, funnels: execution.funnels.map(item => item === funnel ? { ...item } : item) };
  changeFunnelStatus(funnel, 'active');
  reconcileAutomations(before, execution);
  addExamplesAtDifferentStages(execution, leads);
  state.events.unshift(...execution.events);
  Object.assign(state.runs ??= {}, execution.runs);
  Object.assign(state.tasks ??= {}, execution.tasks);
  Object.assign(state.notifications ??= {}, execution.notifications);
  state.legacy[archiveInstalled] = true;
  state.legacy['office-hiring-refusal-v1'] = true;
}
