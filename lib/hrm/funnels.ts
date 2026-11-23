import type { FunnelConfig, HrmState } from './model.ts';
import { cloneAutomation } from '../automation/clone.ts';
import { isEmploymentFunnel } from './funnel-kind.ts';
import { HRM_PROGRAMS } from './programs.ts';
import { ensureProgramFunnels, programFunnelConfigs } from './seed.ts';
import { createStageGraph } from './stage-transitions.ts';
import { demoCandidateTemplate, demoCandidateTemplateId, ensureDemoCandidateTemplate, populateFunnel } from './demo-funnels.ts';

export const funnelStatuses = { draft: 'Черновик', active: 'Активная', archived: 'Архивная' } as const;
export type FunnelStatus = keyof typeof funnelStatuses;
export const funnelStatus = (funnel: FunnelConfig): FunnelStatus => funnel.archived ? 'archived' : funnel.draft ? 'draft' : 'active';
export function funnelStatusOptions(funnel: FunnelConfig) {
  const statuses: FunnelStatus[] = funnelStatus(funnel) === 'draft' ? ['draft', 'active', 'archived'] : ['active', 'archived'];
  return statuses.map(value => ({ value, label: funnelStatuses[value] }));
}

export function funnelCatalog(state: HrmState) {
  return [...state.funnels, ...HRM_PROGRAMS.flatMap(({ id }) =>
    state.funnels.some(funnel => funnel.programId === id) ? [] : programFunnelConfigs(state, id))];
}

export type FunnelDetails = { title: string; description: string; status?: FunnelStatus; templateId?: string };

export function funnelTemplates(state: HrmState, programId: string) {
  const templates = state.templates.filter(card => card.programId === programId);
  return templates.some(card => card.id === demoCandidateTemplateId(programId)) ? templates : [...templates, demoCandidateTemplate(programId)];
}

export function changeFunnelStatus(funnel: FunnelConfig, status: FunnelStatus) {
  if (!funnelStatusOptions(funnel).some(option => option.value === status)) {
    throw new Error('Активную или архивную воронку нельзя вернуть в черновик.');
  }
  if (funnelStatus(funnel) === status) return;
  if (status === 'active' && !funnel.stages.some(stage => stage.id === funnel.startStageId && !stage.archiveStage)) {
    throw new Error('Добавьте стартовый этап перед активацией воронки.');
  }
  Object.assign(funnel, { draft: status === 'draft', archived: status === 'archived', updatedAt: new Date().toISOString() });
}
export const FUNNEL_TITLE_LIMIT = 100;
export const FUNNEL_DESCRIPTION_LIMIT = 512;

export function funnelTitleError(value: string) {
  if (!value.trim()) return 'Введите название воронки.';
  if (value.trim().length > FUNNEL_TITLE_LIMIT) return 'Сократите название до 100 символов.';
  return '';
}

export function saveFunnel(state: HrmState, details: FunnelDetails, programId: string, id?: string, random = Math.random) {
  const titleError = funnelTitleError(details.title);
  if (titleError) throw new Error(titleError);
  const description = details.description.trim();
  if (description.length > FUNNEL_DESCRIPTION_LIMIT) throw new Error('Сократите описание до 512 символов.');
  if (!HRM_PROGRAMS.some(program => program.id === programId)) throw new Error('Выберите доступный процесс.');
  const title = details.title.trim();
  const updatedAt = new Date().toISOString();
  const availableTemplates = funnelTemplates(state, programId);
  const current = id ? funnelCatalog(state).find(item => item.id === id) : undefined;
  const demoTemplate = demoCandidateTemplateId(programId);
  const templateId = details.templateId ?? current?.templateId ?? demoTemplate;
  if (!availableTemplates.some(card => card.id === templateId)
    && !(current?.templateId === templateId && (details.templateId === undefined || current.programId === programId))) {
    throw new Error('Выберите шаблон карточки из выбранного процесса.');
  }
  if (id) {
    const funnel = current;
    if (!funnel) throw new Error('Воронка не найдена.');
    ensureProgramFunnels(state, funnel.programId);
    if (templateId === demoTemplate) ensureDemoCandidateTemplate(state, programId);
    const saved = state.funnels.find(item => item.id === id)!;
    if (details.status) changeFunnelStatus(saved, details.status);
    // Moving the funnel keeps its stable references, including the employment-specific behavior.
    if (isEmploymentFunnel(saved)) saved.kind = 'employment';
    Object.assign(saved, { title, description, programId, templateId, updatedAt });
    return saved;
  }
  ensureProgramFunnels(state, programId);
  const newId = crypto.randomUUID();
  const startStageId = newId + ':0';
  const stages = [{ id: startStageId, title: 'Новый', order: 0 }];
  const created: FunnelConfig = {
    id: newId, title, description, programId, templateId,
    createdAt: updatedAt, updatedAt, draft: true,
    startStageId, stages, graph: createStageGraph(stages), bindings: [],
  };
  state.funnels.push(created);
  ensureDemoCandidateTemplate(state, programId);
  populateFunnel(state, created, random);
  return created;
}

export function duplicateFunnel(state: HrmState, sourceId: string) {
  const source = funnelCatalog(state).find(funnel => funnel.id === sourceId);
  if (!source) throw new Error('Воронка не найдена.');
  ensureProgramFunnels(state, source.programId);
  const id = crypto.randomUUID();
  const stageIds = new Map(source.stages.map((stage, index) => [stage.id, id + ':' + index]));
  const fieldIds = new Map<string, string>();
  for (const definition of Object.values(state.definitions)) if (definition.source === 'custom' && definition.funnelId === sourceId) {
    const fieldId = crypto.randomUUID(); fieldIds.set(definition.id, fieldId);
    state.definitions[fieldId] = { ...structuredClone(definition), id: fieldId, key: fieldId, funnelId: id };
  }
  const now = new Date().toISOString();
  const suffix = ' (копия)';
  state.funnels.push({
    ...structuredClone(source), id,
    title: source.title.slice(0, FUNNEL_TITLE_LIMIT - suffix.length).trimEnd() + suffix,
    createdAt: now, updatedAt: now, draft: true, archived: false,
    kind: isEmploymentFunnel(source) ? 'employment' : undefined,
    startStageId: source.startStageId ? stageIds.get(source.startStageId)! : '',
    finalStageId: source.finalStageId ? stageIds.get(source.finalStageId) : source.finalStageId,
    stages: source.stages.map(stage => ({ ...stage, id: stageIds.get(stage.id)! })),
    automations: source.automations?.map(process => cloneAutomation(process, stageIds, fieldIds)),
    graph: source.graph ? {
      ...structuredClone(source.graph),
      ...(source.graph.tunnels ? { tunnels: source.graph.tunnels.filter(tunnel => !tunnel.sourceFunnelId || tunnel.sourceFunnelId === source.id).map(tunnel => ({ ...tunnel, id: crypto.randomUUID(), sourceFunnelId: id, sourceStageId: stageIds.get(tunnel.sourceStageId)!, targetFunnelId: tunnel.targetFunnelId })) } : {}),
      nodes: source.graph.nodes.map(node => ({ ...node, id: id + ':' + node.id, stageId: stageIds.get(node.stageId)! })),
      edges: source.graph.edges.map(edge => ({ ...edge, id: id + ':' + edge.id, source: id + ':' + edge.source, target: id + ':' + edge.target })),
    } : undefined,
    bindings: source.bindings.map(binding => ({ ...binding, fieldId: fieldIds.get(binding.fieldId) ?? binding.fieldId, fromStageId: stageIds.get(binding.fromStageId) ?? binding.fromStageId })),
  });
}
