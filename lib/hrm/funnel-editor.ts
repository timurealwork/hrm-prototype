import type { FunnelConfig, HrmState, ProcessGraph, StageDefinition } from './model.ts';
import { funnelCatalog } from './funnels.ts';
import { ensureProgramFunnels } from './seed.ts';
import { isEmploymentFunnel } from './funnel-kind.ts';

export type EditorDraft = { stages: StageDefinition[]; graph: ProcessGraph; redirects: Record<string, string> };
export const finalStageId = (stages: StageDefinition[]) => stages.findLast(stage => !stage.archiveStage)?.id;
export const stageColors = [
  { value: 'generic', label: 'Нейтральный' }, { value: 'brand', label: 'Брендовый' },
  { value: 'info', label: 'Информационный' }, { value: 'positive', label: 'Позитивный' },
  { value: 'warning', label: 'Предупреждение' }, { value: 'danger', label: 'Опасность' },
];
export const editorFingerprint = (funnel: FunnelConfig) => JSON.stringify([funnel.stages, funnel.graph]);
export function editorDraft(funnel: FunnelConfig): EditorDraft {
  const stages = structuredClone(funnel.stages).sort((a, b) => a.order - b.order);
  const graph: ProcessGraph = funnel.graph ? structuredClone(funnel.graph) : {
    nodes: stages.map((stage, index) => ({ id: stage.id, kind: 'stage', stageId: stage.id, x: 1 + index * 6, y: 1 })),
    edges: stages.slice(1).map((stage, index) => ({ id: 'initial-' + stage.id, source: stages[index].id, target: stage.id, title: '' })),
    viewport: { x: 0, y: 0, zoom: 1 },
  };
  return { stages, graph, redirects: {} };
}
export function syncStages(draft: EditorDraft, stages: StageDefinition[]): EditorDraft {
  const ids = new Set(stages.map(stage => stage.id));
  const nodes = draft.graph.nodes.filter(node => ids.has(node.stageId));
  const added = stages.filter(stage => !nodes.some(node => node.stageId === stage.id));
  let right = Math.max(-5, ...nodes.map(node => node.x));
  for (const stage of added) {
    right += 6;
    nodes.push({ id: stage.id, stageId: stage.id, kind: 'stage', x: right, y: 1 });
  }
  const nodeIds = new Set(nodes.map(node => node.id));
  return { ...draft, stages: stages.map((stage, order) => ({ ...stage, order })), graph: {
    ...draft.graph, nodes, edges: draft.graph.edges.filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target)),
    ...(draft.graph.tunnels ? { tunnels: draft.graph.tunnels.filter(tunnel =>
      (!draft.stages.some(stage => stage.id === tunnel.sourceStageId) || ids.has(tunnel.sourceStageId)) &&
      (!draft.stages.some(stage => stage.id === tunnel.targetStageId) || ids.has(tunnel.targetStageId))) } : {}),
  } };
}
export function graphErrors(graph: ProcessGraph): string[] {
  const errors: string[] = [];
  const ids = new Set(graph.nodes.map(node => node.id));
  const pairs = new Set<string>();
  if (ids.size !== graph.nodes.length) errors.push('Идентификаторы узлов повторяются.');
  const edgeIds = new Set<string>();
  for (const edge of graph.edges) {
    if (edgeIds.has(edge.id)) errors.push('Идентификаторы связей повторяются.');
    edgeIds.add(edge.id);
    if (!ids.has(edge.source) || !ids.has(edge.target)) errors.push('Связь содержит отсутствующий узел.');
    if (edge.source === edge.target) errors.push('Этап нельзя связать с самим собой.');
    const pair = JSON.stringify([edge.source, edge.target]);
    if (pairs.has(pair)) errors.push('Между этими этапами уже есть связь.');
    pairs.add(pair);
  }
  if (graph.nodes.some(node => !Number.isFinite(node.x) || !Number.isFinite(node.y))) errors.push('Некорректное положение узла.');
  if (![graph.viewport.x, graph.viewport.y, graph.viewport.zoom].every(Number.isFinite) || graph.viewport.zoom <= 0) errors.push('Некорректный масштаб.');
  return [...new Set(errors)];
}
export function graphWarnings(draft: EditorDraft): string[] {
  if (draft.stages.length < 2) return [];
  const { nodes, edges } = draft.graph;
  const start = nodes.find(node => node.stageId === draft.stages[0].id)?.id;
  const end = nodes.find(node => node.stageId === finalStageId(draft.stages))?.id;
  const reachable = new Set([start]);
  for (let i = 0; i < nodes.length; i++) for (const edge of edges) if (reachable.has(edge.source)) reachable.add(edge.target);
  const warnings: string[] = [];
  const deadEnds: string[] = [];
  for (const node of nodes) {
    const stage = draft.stages.find(stage => stage.id === node.stageId);
    if (stage?.archiveStage) continue;
    if (!reachable.has(node.id)) warnings.push(`Недостижим от старта: ${stage?.title}`);
    if (node.id !== end && !edges.some(edge => edge.source === node.id)) {
      deadEnds.push(`Нет исходящей связи: ${stage?.title}`);
    }
  }
  return [...warnings, ...deadEnds];
}
export function saveEditor(state: HrmState, id: string, draft: EditorDraft, expected: string) {
  const current = funnelCatalog(state).find(funnel => funnel.id === id);
  if (!current) throw new Error('Воронка не найдена.');
  if (editorFingerprint(current) !== expected) throw new Error('Воронка изменена в другом окне. Откройте редактор заново перед сохранением.');
  if (!draft.stages.length) throw new Error('Добавьте хотя бы один этап.');
  if (draft.stages.filter(stage => stage.archiveStage).length > 1) throw new Error('В воронке может быть только один архивный этап.');
  const titles = draft.stages.map(stage => stage.title.trim());
  if (titles.some(title => !title || title.length > 100)) throw new Error('Название этапа должно содержать от 1 до 100 символов.');
  if (new Set(titles).size !== titles.length) throw new Error('Названия этапов должны различаться.');
  if (new Set(draft.stages.map(stage => stage.id)).size !== draft.stages.length) throw new Error('Идентификаторы этапов повторяются.');
  const errors = graphErrors(draft.graph);
  if (errors.length) throw new Error(errors.join(' '));
  if (draft.graph.nodes.length !== draft.stages.length || draft.stages.some(stage => draft.graph.nodes.filter(node => node.stageId === stage.id).length !== 1)) throw new Error('Состав графа не соответствует этапам.');
  const ids = new Set(draft.stages.map(stage => stage.id));
  const tunnelSources = new Set(funnelCatalog(state).filter(owner => owner.id !== id).flatMap(owner => (owner.graph?.tunnels ?? []).map(tunnel => (tunnel.sourceFunnelId ?? owner.id) + ':' + tunnel.sourceStageId)));
  for (const tunnel of draft.graph.tunnels ?? []) {
    const target = funnelCatalog(state).find(item => item.id === tunnel.targetFunnelId);
    const sourceId = tunnel.sourceFunnelId ?? id;
    const source = sourceId === id ? { ...current, stages: draft.stages } : funnelCatalog(state).find(item => item.id === sourceId);
    if (source?.canTransferOut === false) throw new Error('Из исходной воронки нельзя передавать лидов.');
    const targetStages = target?.id === id ? draft.stages : target?.stages;
    if (!source?.stages.some(stage => stage.id === tunnel.sourceStageId) || !target || target.id === sourceId || !targetStages?.some(stage => stage.id === tunnel.targetStageId)) throw new Error('Проверьте этапы туннеля и воронку назначения.');
    if (target.archived || target.draft || target.canReceive === false) throw new Error('Воронка назначения недоступна для приёма лидов.');
    if (target.stages.find(stage => stage.id === tunnel.targetStageId)?.transferEntry === false) throw new Error('Этап назначения недоступен для передачи.');
    if (isEmploymentFunnel(target) && ['Утверждены', 'Не утверждены'].includes(target.stages.find(stage => stage.id === tunnel.targetStageId)!.title)) throw new Error('Этап назначения недоступен для передачи.');
    if (tunnelSources.has(sourceId + ':' + tunnel.sourceStageId)) throw new Error('У этапа может быть только один исходящий туннель.');
    tunnelSources.add(sourceId + ':' + tunnel.sourceStageId);
  }
  function destination(stageId: string) {
    const visited = new Set<string>();
    while (!ids.has(stageId)) {
      if (visited.has(stageId) || !draft.redirects[stageId]) throw new Error('Выберите этап для переноса лидов из удалённого этапа.');
      visited.add(stageId);
      stageId = draft.redirects[stageId];
    }
    return stageId;
  }
  // Resolve every reference before changing shared state.
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === id).map(lead => ({ lead, stageId: destination(lead.stageId) }));
  const bindings = current.bindings.map(binding => ({ ...binding, fromStageId: destination(binding.fromStageId) }));
  ensureProgramFunnels(state, current.programId);
  for (const tunnel of draft.graph.tunnels ?? []) {
    const target = funnelCatalog(state).find(item => item.id === tunnel.targetFunnelId)!;
    ensureProgramFunnels(state, target.programId);
    const source = funnelCatalog(state).find(item => item.id === (tunnel.sourceFunnelId ?? id))!;
    ensureProgramFunnels(state, source.programId);
  }
  const saved = state.funnels.find(funnel => funnel.id === id)!;
  saved.stages = draft.stages.map((stage, order) => ({ ...stage, title: stage.title.trim(), order }));
  saved.startStageId = saved.stages[0].id;
  saved.graph = structuredClone(draft.graph);
  saved.bindings = bindings;
  saved.updatedAt = new Date().toISOString();
  for (const { lead, stageId } of leads) lead.stageId = stageId;
}
