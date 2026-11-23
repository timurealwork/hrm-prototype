import type { HrmState, StageDefinition } from '../hrm/model.ts';
import { createCustomField } from '../hrm/custom-fields.ts';
import { DEFAULT_PROGRAM_ID } from '../hrm/programs.ts';
import { createStageGraph } from '../hrm/stage-transitions.ts';
import { createNode, type Automation, type AutomationNode } from './model.ts';

export const REVIEW_FUNNEL = 'demo-candidate-review';
export const SUITABLE_FIELD = 'custom:candidate-review:suitable';
export const RESULT_FIELD = 'custom:candidate-review:result';
export const REVIEW_OWNER = 'Борис Ромашов';

function reviewGraph(stages: StageDefinition[]) {
  const start = `${REVIEW_FUNNEL}:0`;
  const graph = createStageGraph(stages, [[start, `${REVIEW_FUNNEL}:1`], [start, `${REVIEW_FUNNEL}:2`]]);
  const positions = [[1, 4], [7, 1], [7, 7]];
  for (const node of graph.nodes) {
    const position = positions[Number(node.stageId.slice(REVIEW_FUNNEL.length + 1))];
    if (position) [node.x, node.y] = position;
  }
  return graph;
}

/** Fixture uses the same field commands and graph contracts as the editor. */
export function ensureCandidateReview(state: HrmState) {
  const existing = state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL);
  if (existing) {
    existing.graph ??= reviewGraph(existing.stages);
    return;
  }
  const template = state.templates.find(card => card.programId === DEFAULT_PROGRAM_ID && card.active);
  if (!template) return;
  const stages = ['Новый', 'Качественные', 'Отказ'].map((title, order) => ({ id: `${REVIEW_FUNNEL}:${order}`, title, order, color: ['info', 'positive', 'danger'][order] }));
  state.funnels.push({ id: REVIEW_FUNNEL, title: 'Проверка кандидата', description: 'Рабочий пример: две проверки, решение HR и результат.', programId: DEFAULT_PROGRAM_ID, templateId: template.id, startStageId: stages[0].id, stages, graph: reviewGraph(stages), bindings: [], automations: [] });
  createCustomField(state, REVIEW_FUNNEL, { id: SUITABLE_FIELD, label: 'Подходит?', type: 'boolean', scope: 'lead', section: 'Проверка кандидата', defaultValue: null });
  createCustomField(state, REVIEW_FUNNEL, { id: RESULT_FIELD, label: 'Результат проверки', type: 'text', scope: 'lead', section: 'Проверка кандидата' });
  const nodes: AutomationNode[] = [];
  function node(kind: AutomationNode['kind'], title: string, config: AutomationNode['config'] = {}, x = 300) {
    const item = createNode(kind, { x, y: nodes.length * 180 + 60 }); item.id = `${REVIEW_FUNNEL}:node-${nodes.length}`; item.title = title; item.config = { ...item.config, ...config }; nodes.push(item); return item;
  }
  const start = node('lead-created', 'Создан лид');
  const owner = node('assign-owner', 'Назначить ответственного', { owner: REVIEW_OWNER });
  const notify = (title: string, text: string) => node('notify', title, { recipient: REVIEW_OWNER, subject: title, message: text });
  const first = notify('Началась проверка кандидата', 'Проверяем {{name}}. Лид №{{lead.id}}.');
  const split = node('parallel-split', 'Параллельные проверки'); split.outputs = [{ id: 'documents', title: 'Документы' }, { id: 'resume', title: 'Резюме' }];
  const docs = node('task', 'Проверить документы', { subject: 'Проверить документы', message: 'Проверить документы кандидата {{name}}.', owner: REVIEW_OWNER, creator: REVIEW_OWNER, waitForTask: true }, 60);
  const resume = node('task', 'Проверить резюме', { subject: 'Проверить резюме', message: 'Проверить резюме кандидата {{name}}.', owner: REVIEW_OWNER, creator: REVIEW_OWNER, waitForTask: true }, 600);
  const join = node('parallel-join', 'Обе проверки завершены', { joinMode: 'and' }); join.inputs = [{ id: 'documents', title: 'Документы' }, { id: 'resume', title: 'Резюме' }]; split.config.joinId = join.id;
  const checked = notify('Проверки завершены', 'Документы и резюме проверены. Заполните поле «Подходит?».');
  const wait = node('wait-field', 'Ожидать решения HR', { field: SUITABLE_FIELD });
  const condition = node('condition', 'Кандидат подходит?', { condition: { id: 'review-decision', type: 'group', mode: 'and', children: [{ id: 'review-suitable', type: 'rule', field: SUITABLE_FIELD, operator: 'eq', value: 'true' }] } });
  const yes = notify('Кандидат одобрен', 'Кандидат {{name}} подходит.');
  const quality = node('stage-transition', 'Качественные', { stageId: stages[1].id });
  const no = notify('Кандидат не подходит', 'Кандидат {{name}} не подходит.');
  const rejected = node('stage-transition', 'Отказ', { stageId: stages[2].id });
  const end = node('end', 'Завершение');
  const process: Automation = { id: 'candidate-review-process', name: 'Проверка кандидата', version: 1, nodes, edges: [], viewport: { x: 0, y: 0, zoom: 0.6 } };
  function edge(from: AutomationNode, to: AutomationNode, branch = 'next', targetPort?: string) { process.edges.push({ id: `${from.id}:${branch}:${to.id}`, source: from.id, target: to.id, branch, targetPort, title: '' }); }
  edge(start, owner); edge(owner, first); edge(first, split); edge(split, docs, 'documents'); edge(split, resume, 'resume'); edge(docs, join, 'next', 'documents'); edge(resume, join, 'next', 'resume'); edge(join, checked); edge(checked, wait); edge(wait, condition); edge(condition, yes, 'true'); edge(yes, quality); edge(quality, end); edge(condition, no, 'false'); edge(no, rejected); edge(rejected, end);
  process.published = structuredClone(process); process.publishedAt = new Date().toISOString();
  const trigger = createNode('stage-changed', { x: 300, y: 60 }); trigger.config.stageId = stages[1].id;
  const set = createNode('set-field', { x: 300, y: 260 }); set.config = { action: 'set-field', field: RESULT_FIELD, typedValue: 'Одобрен', value: 'Одобрен' };
  const finish = createNode('end', { x: 300, y: 460 });
  const rule: Automation = { id: 'candidate-review-approved', name: 'Результат при переходе в Качественные', version: 1, nodes: [trigger, set, finish], edges: [{ id: 'approved-set', source: trigger.id, target: set.id, branch: 'next', title: '' }, { id: 'approved-end', source: set.id, target: finish.id, branch: 'next', title: '' }], viewport: { x: 0, y: 0, zoom: 1 } };
  rule.published = structuredClone(rule); rule.publishedAt = new Date().toISOString();
  state.funnels.find(funnel => funnel.id === REVIEW_FUNNEL)!.automations = [process, rule];
}
