import { configureField, setField } from '../hrm/commands.ts';
import { createCustomField } from '../hrm/custom-fields.ts';
import { demoCandidateTemplateId, demoFieldId, ensureDemoCandidateTemplate, populateFunnel } from '../hrm/demo-funnels.ts';
import { changeFunnelStatus } from '../hrm/funnels.ts';
import type { FunnelConfig, HrmState, LeadRecord } from '../hrm/model.ts';
import { createStageGraph } from '../hrm/stage-transitions.ts';
import { completeTask, reconcileAutomations } from './live.ts';
import { createNode, type ActionConfig, type Automation, type AutomationNode, type ConditionGroup, type NodeActivation } from './model.ts';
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
type Branch = [title: string, actions: FieldAction[], condition?: ConditionGroup];
const set = (field: string, typedValue: unknown): FieldAction => ({ action: 'set-field', field, typedValue });
const move = (to: Stage, rejectionReason?: string): FieldAction => ({ action: 'stage-transition', stageId: stageId(to), rejectionReason });
const assign = (owner: string): FieldAction => ({ action: 'assign-owner', owner });
const notify = (recipient: string, subject: string, message: string): FieldAction => ({ action: 'notify', recipient, subject, message });
function decision(field: string, answer: boolean): ConditionGroup {
  const id = field + ':' + answer;
  return { id, type: 'group', mode: 'and', children: [{ id: id + ':value', type: 'rule', field, operator: 'eq', value: String(answer) }] };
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
  function universal(title: string, x: number, y: number, branches: Branch[], activation?: NodeActivation) {
    const prefix = process.id + ':group:' + process.nodes.length;
    const groups = branches.map(([label, actions, condition], index) => ({
      id: prefix + ':' + index, title: label, condition, outputId: 'route-' + index,
      actions: actions.map((action, order) => ({ ...action, id: prefix + ':' + index + ':' + order })),
    }));
    const block = node('lead', title, x, y, {
      standard: true, activation, groups, groupMode: 'first', fallbackEnabled: false, onNoMatch: activation ? 'else' : 'wait',
    });
    if (activation) {
      process.entryNodeId = block.id;
      block.inputs = [];
    }
    return block;
  }
  return { process, node, connect, universal };
}

function intakeRule() {
  const { process, node, connect, universal } = rule('intake', 'Новый отклик и проверка кандидата');
  process.viewport = { x: 350, y: 80, zoom: 0.66 };
  const intake = universal('Создан лид', 0, 230, [['Взять в работу', [
    assign(recruiter),
    notify(recruiter, 'Новый отклик', 'Проверьте резюме и документы кандидата {{name}}.'),
    move('screening'),
  ]]], { event: 'lead-created' });
  const split = node('parallel-split', 'Запустить проверки', 280, 230);
  const branches = [{ id: 'resume', title: 'Резюме' }, { id: 'documents', title: 'Документы' }];
  split.outputs = branches;
  const resume = node('task', 'Проверить резюме', 550, 85, {
    subject: 'Проверить резюме', message: 'Сверьте опыт и навыки кандидата {{name}} с требованиями вакансии.',
    owner: recruiter, creator: recruiter, waitForTask: true, plannedMinutes: 15,
  });
  const documents = node('task', 'Проверить документы', 550, 375, {
    subject: 'Проверить документы', message: 'Проверьте комплект документов кандидата {{name}} и наличие согласия.',
    owner: recruiter, creator: recruiter, waitForTask: true, plannedMinutes: 15,
  });
  const join = node('parallel-join', 'Дождаться обеих проверок', 820, 230, { joinMode: 'and' });
  join.inputs = branches;
  split.config.joinId = join.id;
  const reason = 'Не прошёл первичную проверку';
  const choice = universal('Подходит?', 1090, 230, [
    ['Да · приглашение', [
      notify(recruiter, 'Кандидат прошёл скрининг', 'Согласуйте время интервью с кандидатом {{name}}.'),
      move('schedule'),
    ], decision(screeningDecision, true)],
    ['Нет · отказ', [
      notify(recruiter, 'Кандидат не прошёл скрининг', 'Сообщите кандидату {{name}} об отказе.'),
      set(closeReason, reason), move('closed', reason),
    ], decision(screeningDecision, false)],
  ]);
  const invited = node('end', 'Кандидат проходит дальше', 1390, 110);
  const declined = node('end', 'Отказ зафиксирован', 1390, 350);
  connect(intake, split, 'route-0');
  connect(split, resume, 'resume');
  connect(split, documents, 'documents');
  connect(resume, join, 'next', 'resume');
  connect(documents, join, 'next', 'documents');
  connect(join, choice);
  connect(choice, invited, 'route-0');
  connect(choice, declined, 'route-1');
  return process;
}

function stageRule(id: string, name: string, source: Stage, activation: NodeActivation, branches: Branch[]) {
  const { process, node, connect, universal } = rule(id, name);
  const entry = universal(name, 55, 165, branches, activation);
  for (const [index, group] of (entry.config.groups ?? []).entries()) {
    const title = branches.length === 1 ? 'Действия выполнены' : group.title;
    const y = branches.length === 1 ? 165 : 80 + index * 180;
    connect(entry, node('end', title, 395, y), group.outputId);
  }
  process.sourceStageId = stageId(source);
  return process;
}

function hiringRules() {
  const reason = 'Не прошёл собеседование';
  return [
    intakeRule(),
    stageRule('schedule-date', 'Поле заполнено · дата интервью', 'schedule',
      { event: 'field-changed', field: interviewDate, fieldCondition: { op: 'filled' } }, [
        ['Встреча назначена', [set(outcome, 'Интервью назначено'), move('interview')]],
      ]),
    stageRule('interview-entry', 'Вход на этап · собеседование', 'interview',
      { event: 'stage-changed', stageId: stageId('interview') }, [
        ['Передать руководителю', [
          assign(hiringManager),
          notify(hiringManager, 'Собеседование назначено', 'Проведите встречу с кандидатом {{name}} и укажите результат в карточке.'),
        ]],
      ]),
    stageRule('interview-decision', 'Да / Нет · решение по интервью', 'interview',
      { event: 'field-changed', field: interviewDecision, fieldCondition: { op: 'changed' } }, [
        ['Да · согласование условий', [set(outcome, 'Интервью пройдено'), move('terms')], decision(interviewDecision, true)],
        ['Нет · отказ', [
          set(outcome, 'Интервью не пройдено'), set(closeReason, reason),
          notify(recruiter, 'Кандидат не прошёл интервью', 'Сообщите кандидату {{name}} об отказе после интервью.'),
          move('closed', reason),
        ], decision(interviewDecision, false)],
      ]),
    stageRule('terms-ready', 'Одно из · условия согласованы', 'terms',
      { event: 'field-changed', field: termsDecision, fieldCondition: { op: 'in', values: acceptedTerms.map(term => term.id) } }, [
        ['Подготовить оффер', [
          set(outcome, 'Условия согласованы'),
          notify(recruiter, 'Можно подготовить оффер', 'Условия согласованы. Подготовьте предложение для кандидата {{name}}.'),
          move('offer'),
        ]],
      ]),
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

function addExamplesAtDifferentStages(state: HrmState, leads: LeadRecord[]) {
  function step(update: () => void) {
    const before = structuredClone(state);
    update();
    reconcileAutomations(before, state);
  }
  const screened = new Map(leads.slice(0, 7).map((lead, index) => [lead.id, index !== 6]));
  step(() => {
    for (const [id, decision] of screened) setField(state, id, screeningDecision, decision);
    for (const task of Object.values(state.tasks ?? {})) if (screened.has(task.leadId)) completeTask(state, task.id);
  });
  const interviewAt = new Date(Date.now() + 86400000).toISOString();
  step(() => leads.slice(0, 5).forEach(lead => setField(state, lead.id, interviewDate, interviewAt)));
  step(() => leads.slice(0, 4).forEach((lead, index) => setField(state, lead.id, interviewDecision, index !== 3)));
  step(() => leads.slice(0, 3).forEach((lead, index) => setField(state, lead.id, termsDecision, ['agreed', 'exception', 'review'][index])));
}

// Fingerprint of the shipped pre-offer demo. Viewport and publication timestamps are excluded
// so opening the editor alone doesn't turn an otherwise unedited copy into a custom funnel.
function previousStockDemo(funnel: FunnelConfig) {
  if (!funnel.graph || funnel.finalStageId !== stageId('hired')
    || funnel.programId !== programId || funnel.templateId !== demoCandidateTemplateId(programId)
    || funnel.bindings.some(binding => !binding.enabled && [screeningDecision, interviewDecision, interviewDate, closeReason, outcome].includes(binding.fieldId))) return false;
  const { nodes, edges, tunnels } = funnel.graph;
  const automations = (funnel.automations ?? []).map(({ viewport: _viewport, publishedAt: _date, published, ...rule }) => {
    const { viewport: _savedViewport, ...snapshot } = published ?? {};
    return [rule, snapshot];
  });
  const serialized = JSON.stringify([funnel.title, funnel.description, funnel.startStageId, funnel.finalStageId, funnel.stages, nodes, edges, tunnels, automations],
    (_, value) => value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value);
  let hash = 2166136261;
  for (let index = 0; index < serialized.length; index++) hash = Math.imul(hash ^ serialized.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16) === '42a242f0';
}

function upgradeHiring(state: HrmState, funnel: FunnelConfig) {
  const retiredStages = new Map(funnel.stages.filter(stage => ['onboarding', 'ready', 'hired'].some(key => stage.id === stageId(key))).map(stage => [stage.id, stage.title]));
  const retiredFields = new Set(['offer', 'onboarding', 'documents', 'start-date'].map(fieldId));
  const date = new Date().toISOString();
  const oldRules = new Set(['intake', 'interview', 'offer', 'onboarding', 'documents-status', 'start-decision'].map(stageId));
  for (const run of Object.values(state.runs ?? {})) {
    const simulation = run.simulation;
    if (run.funnelId !== funnel.id || !oldRules.has(run.automationId) || !['waiting', 'running'].includes(simulation.status)) continue;
    // Legacy intake runs use the same checks and can finish on surviving stages.
    if (run.automationId === stageId('intake') && !retiredStages.has(state.leads[run.leadId]?.stageId)) continue;
    const message = 'Предыдущий сценарий завершён при обновлении маршрута найма до этапа «Оффер».';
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

/** Installs the demo and runs its candidates through the same published rules as HR. */
export function ensureOfficeHiring(state: HrmState) {
  const existing = state.funnels.find(funnel => funnel.id === OFFICE_HIRING_ID);
  if (existing) {
    if (previousStockDemo(existing)) upgradeHiring(state, existing);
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
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === funnel.id);

  // Existing runs and timers stay in the workspace scheduler.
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
}
