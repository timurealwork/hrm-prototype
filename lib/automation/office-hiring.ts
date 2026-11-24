import { configureField } from '../hrm/commands.ts';
import { createCustomField, initializeCustomDefaults } from '../hrm/custom-fields.ts';
import { demoCandidateTemplateId, demoFieldId, ensureDemoCandidateTemplate, populateFunnel } from '../hrm/demo-funnels.ts';
import { changeFunnelStatus } from '../hrm/funnels.ts';
import type { FunnelConfig, HrmState, LeadRecord, ProcessRun } from '../hrm/model.ts';
import { createStageGraph } from '../hrm/stage-transitions.ts';
import { createNode, type ActionConfig, type Automation, type AutomationNode, type ConditionGroup, type NodeActivation, type Operator } from './model.ts';
import { createPreset } from './standard-node.ts';
import { publishAutomation } from './storage.ts';

export const OFFICE_HIRING_ID = 'demo-customer-support-hiring';
const programId = 'demo-office-recruiting';
const recruiter = 'Борис Ромашов';
const hiringManager = 'Дмитрий Волков';

const stageSpecs = [
  ['application', 'Новый отклик', 'info'],
  ['screening', 'Скрининг HR', 'brand'],
  ['schedule', 'Назначение интервью', 'warning'],
  ['interview', 'Собеседование', 'warning'],
  ['terms', 'Согласование условий', 'brand'],
  ['offer', 'Оффер', 'positive'],
  ['closed', 'Отказ', 'danger'],
  ['archive', 'Архив', 'warning'],
] as const;
type Stage = typeof stageSpecs[number][0];
const stageId = (key: string) => OFFICE_HIRING_ID + ':' + key;
const fieldId = (key: string) => OFFICE_HIRING_ID + ':field:' + key;
const interviewDate = demoFieldId('interviewAt');
const closeReason = fieldId('close-reason');
const screeningDecision = fieldId('screening');
const interviewDecision = fieldId('interview');
const termsDecision = fieldId('terms');
const outcome = fieldId('outcome');
const acceptedTerms = [
  { id: 'agreed', label: 'Согласованы' },
  { id: 'exception', label: 'Согласованы с исключением' },
];

function hiringStages() {
  const stages = stageSpecs.map(([key, title, color], order) => ({
    id: stageId(key), title, order, color, rejectionStage: key === 'closed' || undefined, archiveStage: key === 'archive' || undefined,
  }));
  const graph = createStageGraph(stages, [
    ['application', 'screening'], ['screening', 'schedule'], ['schedule', 'interview'],
    ['interview', 'terms'], ['terms', 'offer'], ['screening', 'closed'], ['interview', 'closed'], ['terms', 'closed'],
  ].map(([from, to]) => [stageId(from), stageId(to)]));
  graph.viewport = { x: 320, y: 105, zoom: 0.56 };
  for (const [index, node] of graph.nodes.entries()) {
    Object.assign(node, index < 6 ? { x: 1 + index * 6, y: 2 }
      : index === 6 ? { x: 30, y: 8 } : { x: 1, y: 8 });
  }
  graph.edges.filter(edge => edge.target === stageId('closed')).forEach((edge, lane) => { edge.lowerLane = lane; });
  return { stages, graph };
}

type FieldAction = Omit<ActionConfig, 'id'>;
const set = (field: string, typedValue: unknown): FieldAction => ({ action: 'set-field', field, typedValue });
const move = (to: Stage, rejectionReason?: string): FieldAction => ({ action: 'stage-transition', stageId: stageId(to), rejectionReason });
const assign = (owner: string): FieldAction => ({ action: 'assign-owner', owner });
const notify = (recipient: string, subject: string, message: string): FieldAction => ({ action: 'notify', recipient, subject, message });
const check = (subject: string, message: string): FieldAction => ({
  action: 'task', subject, message, owner: recruiter, creator: recruiter, waitForTask: true, plannedMinutes: 15,
});

function condition(field: string, operator: Operator, value = ''): ConditionGroup {
  const id = [field, operator, value].join(':');
  return { id, type: 'group', mode: 'and', children: [{ id: id + ':value', type: 'rule', field, operator, value }] };
}

function rule(id: string, name: string) {
  const process: Automation = { id: stageId(id), name, version: 1, nodes: [], edges: [], viewport: { x: 335, y: 70, zoom: 0.86 } };
  function node(kind: AutomationNode['kind'], title: string, x: number, y: number, config: AutomationNode['config'] = {}) {
    const block = createNode(kind, { x, y });
    Object.assign(block, { id: process.id + ':node-' + (process.nodes.length + 1), title, config: { ...block.config, ...config } });
    process.nodes.push(block);
    return block;
  }
  function connect(source: AutomationNode, target: AutomationNode, branch = 'next', targetPort?: string) {
    process.edges.push({ id: [source.id, branch, target.id].join(':'), source: source.id, target: target.id, branch, targetPort, title: '' });
  }
  function universal(title: string, x: number, y: number, actions: FieldAction[], activation?: NodeActivation) {
    const preset = createPreset('lead', { x, y }, process);
    const prefix = process.id + ':group:' + process.nodes.length;
    const block = node('lead', title, x, y, {
      ...preset.config, activation, groups: [{
        id: prefix, title: 'Далее', outputId: 'next',
        actions: actions.map((action, order) => ({ ...action, id: prefix + ':' + order })),
      }],
    });
    block.inputs = preset.inputs;
    if (activation) process.entryNodeId = block.id;
    return block;
  }
  function whenOnStage(source: AutomationNode, stage: Stage) {
    const title = stageSpecs.find(([key]) => key === stage)![1];
    const gate = node('condition', 'Этап: ' + title, 325, 165, { condition: condition('stage', 'eq', stageId(stage)) });
    connect(source, gate);
    connect(gate, node('end', 'Другой этап', 655, 340), 'false');
    return gate;
  }
  return { process, node, connect, universal, whenOnStage };
}

function intakeRule() {
  const { process, node, connect, universal } = rule('intake', 'Новый отклик и проверка кандидата');
  process.viewport = { x: 335, y: 70, zoom: 0.52 };
  const intake = universal('Создан лид', 0, 230, [
    assign(recruiter),
    notify(recruiter, 'Новый отклик', 'Проверьте резюме и документы кандидата {{name}}.'),
    move('screening'),
  ], { event: 'lead-created' });
  const split = node('parallel-split', 'Запустить проверки', 280, 230);
  const branches = [{ id: 'resume', title: 'Резюме' }, { id: 'documents', title: 'Документы' }];
  split.outputs = branches;
  const resume = universal('Проверить резюме', 550, 85, [
    check('Проверить резюме', 'Сверьте опыт и навыки кандидата {{name}} с требованиями вакансии.'),
  ]);
  const documents = universal('Проверить документы', 550, 375, [
    check('Проверить документы', 'Проверьте комплект документов кандидата {{name}} и наличие согласия.'),
  ]);
  const join = node('parallel-join', 'Дождаться обеих проверок', 820, 230, { joinMode: 'and' });
  join.inputs = branches;
  split.config.joinId = join.id;
  const wait = node('wait', 'Дождаться решения HR', 1090, 230, { waitMode: 'condition', condition: condition(screeningDecision, 'filled') });
  const choice = node('condition', 'Подходит?', 1360, 230, { condition: condition(screeningDecision, 'eq', 'true') });
  const reason = 'Не прошёл первичную проверку';
  const approve = universal('Пригласить на интервью', 1630, 85, [
    notify(recruiter, 'Кандидат прошёл скрининг', 'Согласуйте время интервью с кандидатом {{name}}.'),
    move('schedule'),
  ]);
  const decline = universal('Оформить отказ', 1630, 375, [
    notify(recruiter, 'Кандидат не прошёл скрининг', 'Сообщите кандидату {{name}} об отказе.'),
    set(closeReason, reason), move('closed', reason),
  ]);
  connect(intake, split);
  connect(split, resume, 'resume');
  connect(split, documents, 'documents');
  connect(resume, join, 'next', 'resume');
  connect(documents, join, 'next', 'documents');
  connect(join, wait);
  connect(wait, choice);
  connect(choice, approve, 'true');
  connect(choice, decline, 'false');
  connect(approve, node('end', 'Кандидат проходит дальше', 1900, 85));
  connect(decline, node('end', 'Отказ зафиксирован', 1900, 375));
  return process;
}

function stageRule(id: string, name: string, activation: NodeActivation, actions: FieldAction[], source?: Stage) {
  const { process, node, connect, universal, whenOnStage } = rule(id, name);
  const entry = universal(name, 55, 165, source ? [] : actions, activation);
  const lastAction = source ? universal('Выполнить действия', 655, 165, actions) : entry;
  if (source) connect(whenOnStage(entry, source), lastAction, 'true');
  connect(lastAction, node('end', 'Действия выполнены', source ? 985 : 385, 165));
  return process;
}

function interviewRule() {
  const { process, node, connect, universal, whenOnStage } = rule('interview-decision', 'Да / Нет · решение по интервью');
  const entry = universal('Изменение решения по интервью', 55, 165, [], {
    event: 'field-changed', field: interviewDecision, fieldCondition: { op: 'filled' },
  });
  const choice = node('condition', 'Интервью пройдено?', 655, 165, { condition: condition(interviewDecision, 'eq', 'true') });
  const reason = 'Не прошёл собеседование';
  const approve = universal('Согласовать условия', 985, 70, [set(outcome, 'Интервью пройдено'), move('terms')]);
  const decline = universal('Оформить отказ', 985, 270, [
    set(outcome, 'Интервью не пройдено'), set(closeReason, reason),
    notify(recruiter, 'Кандидат не прошёл интервью', 'Сообщите кандидату {{name}} об отказе после интервью.'),
    move('closed', reason),
  ]);
  connect(whenOnStage(entry, 'interview'), choice, 'true');
  connect(choice, approve, 'true');
  connect(choice, decline, 'false');
  connect(approve, node('end', 'Интервью пройдено', 1315, 70));
  connect(decline, node('end', 'Отказ зафиксирован', 1315, 270));
  return process;
}

function hiringRules() {
  return [
    intakeRule(),
    stageRule('schedule-date', 'Поле заполнено · дата интервью',
      { event: 'field-changed', field: interviewDate, fieldCondition: { op: 'filled' } },
      [set(outcome, 'Интервью назначено'), move('interview')], 'schedule'),
    stageRule('interview-entry', 'Вход на этап · собеседование',
      { event: 'stage-changed', stageId: stageId('interview') }, [
        assign(hiringManager),
        notify(hiringManager, 'Собеседование назначено', 'Проведите встречу с кандидатом {{name}} и укажите результат в карточке.'),
      ]),
    interviewRule(),
    stageRule('terms-ready', 'Одно из · условия согласованы',
      { event: 'field-changed', field: termsDecision, fieldCondition: { op: 'in', values: acceptedTerms.map(term => term.id) } }, [
        set(outcome, 'Условия согласованы'),
        notify(recruiter, 'Можно подготовить оффер', 'Условия согласованы. Подготовьте предложение для кандидата {{name}}.'),
        move('offer'),
      ], 'terms'),
  ];
}

function configureHiringFields(state: HrmState) {
  function add(id: string, label: string, type: 'boolean' | 'text' | 'enum', from: Stage, choices?: { id: string; label: string }[]) {
    if (!state.definitions[id]) createCustomField(state, OFFICE_HIRING_ID, { id, label, type, choices, scope: 'lead', section: 'Решения по найму' });
    else state.definitions[id].label = label;
    configureField(state, OFFICE_HIRING_ID, id, stageId(from), false);
  }
  add(screeningDecision, 'Кандидат подходит?', 'boolean', 'screening');
  add(interviewDecision, 'Интервью пройдено?', 'boolean', 'interview');
  add(termsDecision, 'Статус согласования условий', 'enum', 'terms', [...acceptedTerms, { id: 'review', label: 'На пересмотре' }]);
  add(closeReason, 'Причина отказа', 'text', 'application');
  add(outcome, 'Результат найма', 'text', 'application');
  configureField(state, OFFICE_HIRING_ID, interviewDate, stageId('schedule'), false);
}

const sevenStageTitles = [
  ['application', 'Новый отклик'], ['screening', 'Скрининг HR'], ['interview', 'Собеседование'],
  ['offer', 'Оффер'], ['onboarding', 'Подготовка к выходу'], ['hired', 'Вышел на работу'], ['closed', 'Отказ'],
] as const;

function sevenStageDemo(funnel: FunnelConfig) {
  const graph = funnel.graph;
  if (!graph || graph.tunnels?.length || !['Найм специалиста', 'Найм специалиста поддержки'].includes(funnel.title)
    || funnel.stages.length !== sevenStageTitles.length || graph.nodes.length !== sevenStageTitles.length) return false;
  const allowedRules = new Set(['intake', 'screening', 'interview', 'offer', 'onboarding', 'start-decision'].map(stageId));
  if (funnel.automations?.some(rule => !allowedRules.has(rule.id))) return false;
  const stages = [...funnel.stages].sort((a, b) => a.order - b.order);
  if (!sevenStageTitles.every(([key, title], index) => {
    const stage = stages[index];
    return stage.id === stageId(key) && (stage.title === title || key === 'closed' && stage.title === 'Подбор закрыт')
      && !stage.archiveStage && (!stage.rejectionStage || key === 'closed');
  })) return false;
  const nodes = new Map(graph.nodes.map(node => [node.id, node.stageId]));
  const routes = new Set([
    ['application', 'screening'], ['screening', 'interview'], ['interview', 'offer'],
    ['offer', 'onboarding'], ['onboarding', 'hired'], ['screening', 'closed'],
    ['interview', 'closed'], ['offer', 'closed'], ['onboarding', 'closed'],
  ].map(([from, to]) => stageId(from) + ' → ' + stageId(to)));
  return funnel.startStageId === stageId('application') && graph.edges.length === routes.size
    && graph.edges.every(edge => !edge.title && routes.delete(nodes.get(edge.source) + ' → ' + nodes.get(edge.target)));
}

// Fingerprint of the shipped pre-offer demo. Viewport and publication timestamps are excluded
// so opening the editor alone doesn't turn an otherwise unedited copy into a custom funnel.
function previousStockDemo(funnel: FunnelConfig) {
  if (!funnel.graph || funnel.finalStageId !== stageId('hired')
    || funnel.programId !== programId || funnel.templateId !== demoCandidateTemplateId(programId)
    || funnel.bindings.some(binding => !binding.enabled && [screeningDecision, interviewDecision, interviewDate, closeReason, outcome].includes(binding.fieldId))) return false;
  if (sevenStageDemo(funnel)) return true;
  const { nodes, edges, tunnels } = funnel.graph;
  const automations = (funnel.automations ?? []).map(({ viewport: _viewport, publishedAt: _date, published, ...rule }) => {
    const { viewport: _savedViewport, ...snapshot } = published ?? {};
    return [rule, snapshot];
  });
  const title = funnel.title === 'Найм специалиста' ? 'Найм специалиста поддержки' : funnel.title;
  return fingerprint([title, funnel.description, funnel.startStageId, funnel.finalStageId, funnel.stages, nodes, edges, tunnels, automations]) === '42a242f0';
}

function fingerprint(value: unknown) {
  const serialized = JSON.stringify(value,
    (_, value) => value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value);
  let hash = 2166136261;
  for (let index = 0; index < serialized.length; index++) hash = Math.imul(hash ^ serialized.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}

const shippedRuleFingerprints: Record<string, string> = {
  intake: '48410e94', 'schedule-date': '62823970', 'interview-entry': 'd6d91f66',
  'interview-decision': 'dc880ab8', 'terms-ready': '72614d57',
};

function ruleFingerprint({ viewport: _viewport, publishedAt: _publishedAt, published: _published, ...workflow }: Automation) {
  return fingerprint(workflow);
}

function updateShippedRules(state: HrmState, funnel: FunnelConfig) {
  for (const next of hiringRules()) {
    const current = funnel.automations?.find(item => item.id === next.id);
    const previous = shippedRuleFingerprints[next.id.slice(OFFICE_HIRING_ID.length + 1)];
    if (current?.published && ruleFingerprint(current) === previous && ruleFingerprint(current.published) === previous) {
      publishAutomation(state, funnel.id, next, JSON.stringify(current));
    }
  }
}

function upgradeHiring(state: HrmState, funnel: FunnelConfig) {
  const retiredStages = new Map(funnel.stages.filter(stage => ['onboarding', 'ready', 'hired'].some(key => stage.id === stageId(key))).map(stage => [stage.id, stage.title]));
  const retiredFields = new Set(['offer', 'onboarding', 'documents', 'start-date'].map(fieldId));
  const date = new Date().toISOString();
  const earlyDemo = sevenStageDemo(funnel);
  if (earlyDemo) state.legacy['office-hiring-seven-stage'] = structuredClone(funnel);
  const oldRules = new Set(['intake', 'screening', 'interview', 'offer', 'onboarding', 'documents-status', 'start-decision'].map(stageId));
  for (const run of Object.values(state.runs ?? {})) {
    const simulation = run.simulation;
    if (run.funnelId !== funnel.id || !oldRules.has(run.automationId) || !['waiting', 'running'].includes(simulation.status)) continue;
    // Legacy intake runs use the same checks and can finish on surviving stages.
    if (!earlyDemo && run.automationId === stageId('intake') && !retiredStages.has(state.leads[run.leadId]?.stageId)) continue;
    stopRun(state, run, date, 'Предыдущий сценарий завершён при обновлении маршрута найма до этапа «Оффер».');
  }
  for (const lead of Object.values(state.leads)) {
    if (lead.funnelId !== funnel.id) continue;
    const oldStage = retiredStages.get(lead.stageId);
    if (!oldStage) continue;
    const oldId = lead.stageId;
    lead.stageId = stageId('offer');
    if (lead.snapshot?.stageOrder?.[oldId] !== undefined) lead.snapshot.stageOrder[lead.stageId] = lead.snapshot.stageOrder[oldId];
    state.events.unshift({
      id: crypto.randomUUID(), personId: lead.candidateId, attemptId: 'participation-' + lead.id, process: 'Найм специалиста',
      type: 'stage', categories: ['stage'], date, author: 'Система', title: 'Этап изменён при обновлении воронки',
      changes: [{ field: 'Этап', before: oldStage, after: 'Оффер', kind: 'stage' }],
    });
  }
  for (const id of retiredFields) if (state.definitions[id]) state.definitions[id].retired = true;
  const oldBindings = new Map(funnel.bindings.map(binding => [binding.fieldId, binding]));
  Object.assign(funnel, {
    ...hiringStages(), title: 'Найм специалиста', finalStageId: stageId('offer'), automations: [], updatedAt: date,
    description: 'Подбор специалиста от первого отклика до оффера.',
    bindings: funnel.bindings.filter(binding => !retiredFields.has(binding.fieldId)).map(binding =>
      retiredStages.has(binding.fromStageId) ? { ...binding, fromStageId: stageId('offer') } : binding),
  });
  configureHiringFields(state);
  funnel.bindings = funnel.bindings.map(binding => oldBindings.has(binding.fieldId)
    ? { ...binding, ...oldBindings.get(binding.fieldId),
        fromStageId: retiredStages.has(oldBindings.get(binding.fieldId)!.fromStageId) ? stageId('offer') : oldBindings.get(binding.fieldId)!.fromStageId }
    : binding);
  for (const process of hiringRules()) publishAutomation(state, funnel.id, process, null);
}

const quietDemoKey = 'office-hiring-quiet-demo';
const exampleStages: readonly Stage[] = [
  'application', 'screening', 'schedule', 'interview', 'terms', 'offer', 'closed',
  'application', 'screening', 'interview', 'application', 'screening', 'schedule', 'terms', 'screening', 'application',
];
const progressedStages: readonly Stage[] = ['schedule', 'interview', 'terms', 'offer'];

function seedHiringExamples(state: HrmState, leads: LeadRecord[], date: string, recordChanges = false) {
  for (const [index, lead] of leads.entries()) {
    const stage = exampleStages[index % exampleStages.length];
    const original = stageSpecs.find(([key]) => stageId(key) === lead.stageId);
    const next = stageSpecs.find(([key]) => key === stage)!;
    lead.stageId = stageId(stage);
    lead.owner = stage === 'application' ? 'Анна Смирнова' : stage === 'interview' || stage === 'terms' ? hiringManager : recruiter;
    delete lead.automationOnActivation;
    initializeCustomDefaults(state, lead);
    const candidate = state.candidates[lead.candidateId];
    const put = (id: string, value: unknown) => {
      const definition = state.definitions[id];
      if (!definition || definition.retired) return;
      const values = definition.scope === 'candidate' ? candidate.values : lead.values;
      values[id] ??= { value, origin: 'Демо-пул' };
    };
    put(demoFieldId('experienceSummary'), [
      'Вёл отчётность и координировал работу с внутренними заказчиками.',
      'Обрабатывал обращения клиентов и готовил материалы для команды.',
      'Анализировал операционные показатели и оптимизировал документооборот.',
    ][index % 3]);
    put(demoFieldId('skills'), index % 2 ? ['Работа с клиентами'] : ['Аналитика', 'Документооборот']);
    if (stage !== 'application') {
      put(demoFieldId('processingConsent'), true);
      put(demoFieldId('documentStatus'), ['screening', 'closed'].includes(stage) ? 'На проверке' : 'Проверен');
    }
    if (progressedStages.includes(stage)) {
      put(screeningDecision, true);
      put(demoFieldId('reviewComment'), 'Опыт соответствует требованиям вакансии.');
    }
    if (stage === 'interview' || stage === 'terms' || stage === 'offer') {
      const days = stage === 'interview' ? 1 + index % 5 : -1 - index % 5;
      put(interviewDate, new Date(Date.parse(date) + days * 86_400_000).toISOString());
      if (stage === 'interview') put(outcome, 'Интервью назначено');
    }
    if (stage === 'terms' || stage === 'offer') {
      put(interviewDecision, true);
      put(demoFieldId('interviewSummary'), 'Подтвердил опыт на практике. Согласовали круг задач и обсудили график.');
      put(termsDecision, stage === 'terms' ? 'review' : acceptedTerms[Math.floor(index / exampleStages.length) % acceptedTerms.length].id);
      put(outcome, stage === 'terms' ? 'Интервью пройдено' : 'Условия согласованы');
    }
    if (stage === 'closed') {
      lead.rejectionReason = 'Не прошёл первичную проверку';
      put(screeningDecision, false);
      put(closeReason, lead.rejectionReason);
      put(outcome, 'Не прошёл скрининг');
    }
    if (recordChanges && original && original[0] !== stage) state.events.unshift({
      id: crypto.randomUUID(), personId: lead.candidateId, attemptId: 'participation-' + lead.id, process: 'Найм специалиста',
      type: 'stage', categories: ['stage'], date, author: 'Система', title: 'Этап задан для демонстрации',
      text: stage === 'closed' ? lead.rejectionReason : undefined,
      changes: [{ field: 'Этап', before: original[1], after: next[1], kind: 'stage' }],
    });
  }
}

function refreshExistingExamples(state: HrmState, funnel: FunnelConfig) {
  if (state.legacy[quietDemoKey]) return;
  const eventsByCandidate = Map.groupBy(state.events, event => event.personId);
  const runsByLead = Map.groupBy(Object.values(state.runs ?? {}), run => run.leadId);
  const leadsWithCompletedTasks = new Set(Object.values(state.tasks ?? {}).filter(task => task.status === 'completed').map(task => task.leadId));
  const commentedAttempts = new Set(state.comments.map(comment => comment.attemptId));
  const date = new Date().toISOString();
  const resetRuns = new Set<string>();
  const leads = Object.values(state.leads).filter(lead => {
    if (lead.funnelId !== funnel.id || !lead.active || ![stageId('application'), stageId('screening')].includes(lead.stageId)
      || !['Анна Смирнова', recruiter].includes(lead.owner)) return false;
    const attempt = 'participation-' + lead.id;
    const events = eventsByCandidate.get(lead.candidateId) ?? [];
    const addedFromPool = events.find(event => event.attemptId === attempt && event.type === 'added'
      && event.author === 'HRM' && event.title === 'Добавлен в воронку из демо-пула');
    if (!addedFromPool || commentedAttempts.has(attempt)) return false;
    const history = events.filter(event => (!event.attemptId || event.attemptId === attempt)
      && event !== addedFromPool && event.type !== 'automation-stopped');
    const initialChanges = new Map([
      ['owner', ['Анна Смирнова', recruiter]], ['stage', ['Новый отклик', 'Скрининг HR']],
    ]);
    if (history.some(event => {
      const expected = initialChanges.get(event.type);
      const change = event.changes?.[0];
      return !expected || event.text || event.changes?.length !== 1 || change?.before !== expected[0] || change.after !== expected[1]
        || !initialChanges.delete(event.type);
    })) return false;
    const runs = runsByLead.get(lead.id) ?? [];
    if (runs.length > 1 || runs.some(run => run.automationId !== stageId('intake') || run.simulation.event.kind !== 'lead-created'
      || !['running', 'waiting', 'stopped'].includes(run.simulation.status))) return false;
    if (leadsWithCompletedTasks.has(lead.id)) return false;
    for (const run of runs) {
      resetRuns.add(run.id);
      stopRun(state, run, date, 'Стартовый запуск из демо-пула завершён при подготовке примеров.');
    }
    return true;
  });
  for (const task of Object.values(state.tasks ?? {})) {
    if (task.status === 'open' && resetRuns.has(task.runId)) delete state.tasks![task.id];
  }
  for (const notification of Object.values(state.notifications ?? {})) {
    if (!notification.read && resetRuns.has(notification.runId) && notification.title === 'Новый отклик') delete state.notifications![notification.id];
  }
  seedHiringExamples(state, leads, date, true);
  state.legacy[quietDemoKey] = true;
}

function stopRun(state: HrmState, run: ProcessRun, date: string, message: string) {
  const simulation = run.simulation;
  if (simulation.status === 'stopped') return;
  simulation.status = 'stopped';
  simulation.queue = [];
  simulation.pending = [];
  simulation.log.push({ step: simulation.log.length + 1, nodeId: simulation.activeNodeId ?? '', time: Date.parse(date), lead: simulation.lead, message });
  const lead = state.leads[run.leadId];
  if (lead) state.events.unshift({
    id: crypto.randomUUID(), personId: lead.candidateId, attemptId: 'participation-' + lead.id, process: 'Найм специалиста',
    type: 'automation-stopped', categories: ['system'], date, author: 'Система', title: 'Автоматизация остановлена', text: message,
  });
}

/** Installs a quiet demo cohort. Leads created through the workspace start the published rules normally. */
export function ensureOfficeHiring(state: HrmState) {
  const existing = state.funnels.find(funnel => funnel.id === OFFICE_HIRING_ID);
  if (existing) {
    const upgraded = previousStockDemo(existing);
    if (upgraded) upgradeHiring(state, existing);
    else if (existing.title === 'Найм специалиста поддержки') existing.title = 'Найм специалиста';
    if (existing.title === 'Найм специалиста' && existing.startStageId === stageId('application') && existing.finalStageId === stageId('offer')
      && stageSpecs.every(([key, title]) => existing.stages.some(stage => stage.id === stageId(key) && stage.title === title))) {
      const intake = existing.automations?.find(item => item.id === stageId('intake'))?.published;
      if (upgraded || intake && [shippedRuleFingerprints.intake, ruleFingerprint(intakeRule())].includes(ruleFingerprint(intake))) {
        refreshExistingExamples(state, existing);
      }
      updateShippedRules(state, existing);
    }
    return;
  }
  const template = ensureDemoCandidateTemplate(state, programId);
  const date = new Date().toISOString();
  const funnel: FunnelConfig = {
    id: OFFICE_HIRING_ID, programId, templateId: template.id, title: 'Найм специалиста',
    description: 'Подбор специалиста от первого отклика до оффера.',
    draft: true, startStageId: stageId('application'), finalStageId: stageId('offer'),
    ...hiringStages(), bindings: [], createdAt: date, updatedAt: date,
  };
  state.funnels.push(funnel);
  configureHiringFields(state);
  for (const process of hiringRules()) publishAutomation(state, funnel.id, process, null);
  populateFunnel(state, funnel);
  seedHiringExamples(state, Object.values(state.leads).filter(lead => lead.funnelId === funnel.id), date);
  changeFunnelStatus(funnel, 'active');
  state.legacy[quietDemoKey] = true;
}
