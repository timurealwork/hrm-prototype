import type { HrmState } from '../hrm/model.ts';
import { DEFAULT_PROGRAM_ID } from '../hrm/programs.ts';
import { createStageGraph } from '../hrm/stage-transitions.ts';
import { fieldToStageAutomation } from './model.ts';

export const HIRING_DEMO_ID = 'demo-hiring-automation';
export function ensureHiringDemo(state: HrmState) {
  const existing = state.funnels.find(funnel => funnel.id === HIRING_DEMO_ID);
  if (existing) {
    existing.graph ??= createStageGraph(existing.stages);
    return;
  }
  const template =
    state.templates.find((card) => card.programId === DEFAULT_PROGRAM_ID && card.active) ??
    state.templates.find((card) => card.programId === DEFAULT_PROGRAM_ID);
  if (!template) return;
  const titles = [
    'Новый отклик',
    'Проверка резюме',
    'Звонок HR',
    'Собеседование',
    'Оффер',
    'Выход на работу',
  ];
  const colors = ['info', 'brand', 'info', 'warning', 'positive', 'positive'];
  const stages = titles.map((title, order) => ({
    id: `${HIRING_DEMO_ID}:${order}`,
    title,
    order,
    color: colors[order],
  }));
  const rule = fieldToStageAutomation('resume', stages[1].id, stages[1].title);
  rule.id = HIRING_DEMO_ID + ':resume-rule';
  rule.sourceStageId = stages[0].id;
  state.funnels.push({
    id: HIRING_DEMO_ID,
    title: 'Найм сотрудника — учебная воронка',
    description:
      'Пример из шести этапов. В «Новом отклике» заполненное резюме переводит тестового лида на «Проверку резюме».',
    programId: DEFAULT_PROGRAM_ID,
    templateId: template.id,
    stages,
    graph: createStageGraph(stages),
    startStageId: stages[0].id,
    bindings: [],
    automations: [rule],
    createdAt: '2026-11-08T12:00:00Z',
    updatedAt: '2026-11-08T12:00:00Z',
  });
}
