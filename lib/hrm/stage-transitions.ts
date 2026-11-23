import type { FunnelConfig, ProcessGraph, StageDefinition } from './model.ts';

export type StageModel = Pick<FunnelConfig, 'stages' | 'graph'>;
type StageRoute = readonly [sourceId: string, targetId: string];

export function createStageGraph(stages: readonly StageDefinition[], routes?: readonly StageRoute[]): ProcessGraph {
  const ordered = [...stages].sort((a, b) => a.order - b.order);
  const ordinary = ordered.filter(stage => !stage.archiveStage);
  const stageIds = new Set(ordinary.map(stage => stage.id));
  const transitions = routes ?? ordinary.slice(1).map((stage, index): StageRoute => [ordinary[index].id, stage.id]);
  return {
    nodes: ordered.map((stage, index) => ({ id: stage.id, kind: 'stage', stageId: stage.id, x: 1 + index * 6, y: 1 })),
    edges: transitions.filter(([source, target]) => stageIds.has(source) && stageIds.has(target))
      .map(([source, target]) => ({ id: `initial-${source}-${target}`, source, target, title: '' })),
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}

export function outgoingStages(model: StageModel, fromStageId: string): StageDefinition[] {
  const graph = model.graph;
  if (!graph || !model.stages.some(stage => stage.id === fromStageId && !stage.archiveStage)) return [];
  const source = graph.nodes.find(node => node.stageId === fromStageId)?.id;
  const targets = new Set(graph.edges.filter(edge => edge.source === source).map(edge => edge.target));
  const stageIds = new Set(graph.nodes.filter(node => targets.has(node.id)).map(node => node.stageId));
  return model.stages.filter(stage => !stage.archiveStage && stage.id !== fromStageId && stageIds.has(stage.id))
    .sort((a, b) => a.order - b.order);
}

export function stageRouteError(model: StageModel, fromStageId: string, toStageId: string) {
  const target = model.stages.find(stage => stage.id === toStageId && !stage.archiveStage);
  if (!target) return 'Выберите допустимый этап.';
  if (fromStageId === toStageId || outgoingStages(model, fromStageId).some(stage => stage.id === toStageId)) return null;
  const source = model.stages.find(stage => stage.id === fromStageId);
  return source
    ? `На схеме воронки нет прямого перехода «${source.title}» → «${target.title}».`
    : 'Исходный этап отсутствует в текущей воронке.';
}
