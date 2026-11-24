import type { FunnelConfig, HrmState, ProcessGraph, StageDefinition } from './model.ts';
import { createStageGraph, outgoingStages } from './stage-transitions.ts';
import { funnelCatalog } from './funnels.ts';
import { ensureProgramFunnels } from './seed.ts';
import { isEmploymentFunnel } from './funnel-kind.ts';

// An undefined role follows the stage order. Null records a role the user cleared.
export type EditorDraft = { stages: StageDefinition[]; graph: ProcessGraph; redirects: Record<string, string>; startStageId?: string | null; finalStageId?: string | null };
export type StageRole = 'start' | 'final' | 'archive' | 'rejection';
const firstOrdinaryStage = (stages: StageDefinition[]) => stages.find(stage => !stage.archiveStage && !stage.rejectionStage);
export function startStageId(draft: EditorDraft) {
  if (draft.startStageId !== undefined) return draft.startStageId ?? undefined;
  return draft.stages.find(stage => !stage.archiveStage && !stage.rejectionStage && stage.id !== draft.finalStageId)?.id;
}
export function finalStageId(draft: EditorDraft) {
  if (draft.finalStageId !== undefined) return draft.finalStageId ?? undefined;
  const start = startStageId(draft);
  return draft.stages.findLast(stage => !stage.archiveStage && !stage.rejectionStage && stage.id !== start)?.id;
}
export const editorEntryStageId = (draft: EditorDraft) => startStageId(draft) ?? firstOrdinaryStage(draft.stages)?.id ?? draft.stages[0]?.id ?? '';
export function stageTitleError(stage: StageDefinition, stages: StageDefinition[]) {
  const title = stage.title.trim();
  if (!title || title.length > 100) return 'Название этапа должно содержать от 1 до 100 символов.';
  if (stages.some(other => other.id !== stage.id && other.title.trim() === title)) return 'Названия этапов должны различаться.';
}
export const stageColors = [
  { value: 'generic', label: 'Нейтральный' }, { value: 'brand', label: 'Брендовый' },
  { value: 'info', label: 'Информационный' }, { value: 'positive', label: 'Позитивный' },
  { value: 'warning', label: 'Предупреждение' }, { value: 'danger', label: 'Опасность' },
];
export const editorFingerprint = (funnel: FunnelConfig) => JSON.stringify([funnel.stages, funnel.graph, funnel.startStageId, funnel.manualStartStage, funnel.finalStageId]);
export function editorDraft(funnel: FunnelConfig): EditorDraft {
  const stages = structuredClone(funnel.stages).sort((a, b) => a.order - b.order);
  const graph = funnel.graph ? structuredClone(funnel.graph) : createStageGraph(stages);
  const hasOrdinaryStage = (id: string | null | undefined) => stages.some(stage => stage.id === id && !stage.archiveStage && !stage.rejectionStage);
  const automaticStart = stages.find(stage => !stage.archiveStage && !stage.rejectionStage && stage.id !== funnel.finalStageId) ?? firstOrdinaryStage(stages);
  const manualStart = funnel.manualStartStage || funnel.startStageId !== automaticStart?.id;
  const start = funnel.manualStartStage === null ? null : manualStart && hasOrdinaryStage(funnel.startStageId) ? funnel.startStageId : undefined;
  const final = funnel.finalStageId === null || (funnel.finalStageId !== start && hasOrdinaryStage(funnel.finalStageId)) ? funnel.finalStageId : undefined;
  return { stages, graph, redirects: {}, startStageId: start, finalStageId: final };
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
  const keepsRole = (id: string | null | undefined) => id === null || stages.some(stage => stage.id === id && !stage.archiveStage && !stage.rejectionStage);
  return { ...draft, startStageId: keepsRole(draft.startStageId) ? draft.startStageId : undefined,
    finalStageId: keepsRole(draft.finalStageId) ? draft.finalStageId : undefined,
    stages: stages.map((stage, order) => ({ ...stage, order })), graph: {
    ...draft.graph, nodes, edges: draft.graph.edges.filter(edge => nodeIds.has(edge.source) && nodeIds.has(edge.target)),
    ...(draft.graph.tunnels ? { tunnels: draft.graph.tunnels.filter(tunnel =>
      (!draft.stages.some(stage => stage.id === tunnel.sourceStageId) || ids.has(tunnel.sourceStageId)) &&
      (!draft.stages.some(stage => stage.id === tunnel.targetStageId) || ids.has(tunnel.targetStageId))) } : {}),
  } };
}

export function insertStageIntoTransition(draft: EditorDraft, edgeId: string, stage: StageDefinition, secondEdgeId: string, position: { x: number; y: number }, shifted?: ReadonlyMap<string, { x: number; y: number }>): EditorDraft | undefined {
  const edge = draft.graph.edges.find(item => item.id === edgeId);
  if (!edge) return;
  const sourceIndex = draft.graph.nodes.findIndex(node => node.id === edge.source);
  const targetIndex = draft.graph.nodes.findIndex(node => node.id === edge.target);
  const sourceStageIndex = draft.stages.findIndex(item => item.id === draft.graph.nodes[sourceIndex]?.stageId && !item.archiveStage);
  const targetStageIndex = draft.stages.findIndex(item => item.id === draft.graph.nodes[targetIndex]?.stageId && !item.archiveStage);
  if (sourceStageIndex < 0 || targetStageIndex < 0) return;

  const stages = [...draft.stages];
  stages.splice(Math.max(sourceStageIndex, targetStageIndex), 0, stage);
  const next = syncStages(draft, stages);
  const nodes = next.graph.nodes.filter(node => node.stageId !== stage.id).map(node => {
    const position = shifted?.get(node.id);
    return position ? { ...node, ...position } : node;
  });
  nodes.splice(Math.max(sourceIndex, targetIndex), 0, { id: stage.id, stageId: stage.id, kind: 'stage', ...position });
  return { ...next, graph: { ...next.graph, nodes, edges: next.graph.edges.flatMap(item => item.id === edgeId ? [
    { ...item, target: stage.id },
    { id: secondEdgeId, source: stage.id, target: item.target, title: '' },
  ] : [item]) } };
}
export function toggleStageRole(draft: EditorDraft, id: string, role: StageRole): EditorDraft {
  const selectedStage = draft.stages.find(stage => stage.id === id);
  if (!selectedStage) return draft;
  const start = startStageId(draft);
  const final = finalStageId(draft);
  const active = { start: start === id, final: final === id, archive: !!selectedStage.archiveStage, rejection: !!selectedStage.rejectionStage };
  if (active[role]) {
    const next: EditorDraft = {
      ...draft,
      stages: role === 'archive' || role === 'rejection' ? draft.stages.map(stage => stage.id === id ? { ...stage, archiveStage: undefined, rejectionStage: undefined } : stage) : draft.stages,
      startStageId: role === 'start' ? null : draft.startStageId,
      finalStageId: role === 'final' ? null : draft.finalStageId,
    };
    if (startStageId(next) === id) next.startStageId = start ?? null;
    if (finalStageId(next) === id) next.finalStageId = final ?? null;
    return next;
  }
  const stages = draft.stages.map(stage => {
    if (stage.id === id) return { ...stage, archiveStage: role === 'archive' || undefined, rejectionStage: role === 'rejection' || undefined };
    if (role === 'archive' && stage.archiveStage) return { ...stage, archiveStage: undefined };
    if (role === 'rejection' && stage.rejectionStage) return { ...stage, rejectionStage: undefined };
    return stage;
  });
  return {
    ...draft,
    stages,
    startStageId: role === 'start' ? id : draft.startStageId === id ? undefined : draft.startStageId,
    finalStageId: role === 'final' ? id : draft.finalStageId === id ? undefined : draft.finalStageId,
  };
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
export function unreachableStages(draft: EditorDraft): { nodeId: string; title: string }[] {
  if (draft.stages.length < 2) return [];
  const { nodes } = draft.graph;
  const startId = startStageId(draft);
  const reachable = new Set(startId ? [startId] : []);
  for (const stageId of reachable) for (const stage of outgoingStages(draft, stageId)) reachable.add(stage.id);
  return nodes.flatMap(node => {
    if (reachable.has(node.stageId)) return [];
    const stage = draft.stages.find(stage => stage.id === node.stageId);
    return stage && !stage.archiveStage ? [{ nodeId: node.id, title: stage.title }] : [];
  });
}
export function saveEditor(state: HrmState, id: string, draft: EditorDraft, expected: string) {
  const current = funnelCatalog(state).find(funnel => funnel.id === id);
  if (!current) throw new Error('Воронка не найдена.');
  if (editorFingerprint(current) !== expected) throw new Error('Воронка изменена в другом окне. Откройте редактор заново перед сохранением.');
  if (draft.stages.filter(stage => stage.rejectionStage).length > 1) throw new Error('В воронке может быть только один этап отказа.');
  if (draft.stages.filter(stage => stage.archiveStage).length > 1) throw new Error('В воронке может быть только один архивный этап.');
  if (draft.startStageId && draft.startStageId === draft.finalStageId) throw new Error('У этапа может быть только одна роль.');
  for (const stage of draft.stages) {
    const error = stageTitleError(stage, draft.stages);
    if (error) throw new Error(error);
  }
  for (const roleId of [draft.startStageId, draft.finalStageId]) {
    if (roleId && !draft.stages.some(stage => stage.id === roleId && !stage.archiveStage && !stage.rejectionStage)) throw new Error('Старт и финал можно назначить только обычным этапам.');
  }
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
  const entryStageId = editorEntryStageId(draft);
  function destination(stageId: string) {
    if (!draft.stages.length) return '';
    const visited = new Set<string>();
    while (!ids.has(stageId)) {
      if (!stageId) return entryStageId;
      const redirect = draft.redirects[stageId];
      if (visited.has(stageId) || redirect === undefined) throw new Error('Выберите этап для переноса лидов из удалённого этапа.');
      visited.add(stageId);
      stageId = redirect;
    }
    return stageId;
  }
  // Resolve every reference before changing shared state.
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === id).map(lead => ({ lead, stageId: destination(lead.stageId) }));
  const bindings = current.bindings.map(binding => ({
    ...binding,
    fromStageId: destination(binding.fromStageId),
    ...(binding.requiredFromStageId && { requiredFromStageId: destination(binding.requiredFromStageId) }),
  }));
  ensureProgramFunnels(state, current.programId);
  for (const tunnel of draft.graph.tunnels ?? []) {
    const target = funnelCatalog(state).find(item => item.id === tunnel.targetFunnelId)!;
    ensureProgramFunnels(state, target.programId);
    const source = funnelCatalog(state).find(item => item.id === (tunnel.sourceFunnelId ?? id))!;
    ensureProgramFunnels(state, source.programId);
  }
  const saved = state.funnels.find(funnel => funnel.id === id)!;
  saved.stages = draft.stages.map((stage, order) => ({ ...stage, title: stage.title.trim(), order }));
  saved.startStageId = entryStageId;
  saved.manualStartStage = draft.startStageId === null ? null : draft.startStageId ? true : undefined;
  saved.finalStageId = draft.finalStageId;
  saved.graph = structuredClone(draft.graph);
  saved.bindings = bindings;
  saved.updatedAt = new Date().toISOString();
  for (const { lead, stageId } of leads) lead.stageId = stageId;
}
