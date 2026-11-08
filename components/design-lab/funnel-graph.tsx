'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background, BackgroundVariant, EdgeLabelRenderer, Handle, MiniMap, Panel, Position,
  ReactFlow, applyNodeChanges, getBezierPath, type Connection, type Edge, type EdgeProps,
  type Node, type NodeProps, type ReactFlowInstance,
} from '@xyflow/react';
import { Alert, Button, Chips, Color, Input, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Focus, Minus, Plus, Waypoints } from 'lucide-react';
import { graphErrors, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { ProcessEdge, ProcessGraph, StageDefinition } from '@/lib/hrm/model';
import { Choice } from './kit-field';
import '@xyflow/react/dist/style.css';

type StageNode = Node<{ stage: StageDefinition; start: boolean; final: boolean; automationCount?: number }, 'stage'>;
type ArcEdge = Edge<{ offsetIndex: number; title: string; showLabel: boolean }, 'transition-arc'>;
type Selection = { kind: 'node' | 'edge'; id: string } | null;

function StageNodeView({ data, selected }: NodeProps<StageNode>) {
  return <div className="fe-flow-node" data-selected={selected}>
    <Handle type="target" id="target" position={Position.Left} isConnectableStart={false} className="fe-flow-port fe-flow-port-target" aria-label={`Вход в этап ${data.stage.title}`} />
    <Handle type="source" id="source" position={Position.Right} className="fe-flow-port fe-flow-port-source" aria-label={`Выход из этапа ${data.stage.title}`} />
    <div className="fe-row"><span className="fe-stage-dot" data-color={data.stage.color ?? 'generic'} /><Text weight="bold">{data.stage.title}</Text></div>
    {!!data.automationCount && <Text>Автоматизаций: {data.automationCount}</Text>}
    {(data.start || data.final) && <div className="fe-row fe-node-badges">
      {data.start && <Chips asChild size={Size.Sm}><span>Старт</span></Chips>}
      {data.final && <Chips asChild size={Size.Sm}><span>Финал</span></Chips>}
    </div>}
  </div>;
}

// Curves leave and enter horizontally to match the side ports.
function TransitionArcEdge({ id, sourceX, sourceY, targetX, targetY, selected, data }: EdgeProps<ArcEdge>) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY,
    sourcePosition: Position.Right, targetPosition: Position.Left,
    curvature: 0.25 + (data?.offsetIndex ?? 0) * 0.1,
  });
  const markerId = `transition-arrow-${id}`.replace(/[^a-zA-Z0-9_-]/g, '-');
  return <g className="fe-flow-arc" data-selected={selected}>
    <defs><marker id={markerId} markerWidth="8" markerHeight="8" viewBox="0 0 8 8" refX="7" refY="4" orient="auto-start-reverse"><path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" /></marker></defs>
    <path d={path} className="react-flow__edge-interaction fe-flow-arc-hit" />
    <path id={id} d={path} className="react-flow__edge-path fe-flow-arc-line" markerEnd={`url(#${markerId})`} />
    {data?.showLabel && <EdgeLabelRenderer><div className="fe-flow-edge-label" style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>{data.title}</div></EdgeLabelRenderer>}
  </g>;
}
export const funnelStageNodeTypes = { stage: StageNodeView };
export const funnelStageEdgeTypes = { 'transition-arc': TransitionArcEdge };

export function FunnelGraph({ draft, onChange, onEditStage, onPendingChange }: {
  draft: EditorDraft; onChange: (next: EditorDraft) => void; onEditStage: (stage: StageDefinition) => void; onPendingChange: (pending: boolean) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<number | null>(null);
  const [instance, setInstance] = useState<ReactFlowInstance<StageNode, ArcEdge> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<'edge' | 'stage-links' | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectTarget, setConnectTarget] = useState('');
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const latest = useRef({ draft, onChange });
  latest.current = { draft, onChange };
  useEffect(() => {
    const value = parseFloat(getComputedStyle(surface.current!).getPropertyValue('--generic-spacing-20'));
    if (Number.isFinite(value) && value > 0) setUnit(value);
  }, []);
  const nodesFromState = useMemo<StageNode[]>(() => unit ? draft.graph.nodes.map(node => ({
    id: node.id, type: 'stage', position: { x: node.x * unit, y: node.y * unit },
    selected: selection?.kind === 'node' && selection.id === node.id,
    data: { stage: draft.stages.find(stage => stage.id === node.stageId)!, start: node.stageId === draft.stages[0]?.id, final: node.stageId === draft.stages.at(-1)?.id },
  })) : [], [draft.graph.nodes, draft.stages, unit, selection]);
  const [nodes, setNodes] = useState<StageNode[]>([]);
  const nodesRef = useRef(nodes);
  useEffect(() => { nodesRef.current = nodesFromState; setNodes(nodesFromState); }, [nodesFromState]);
  const edges = useMemo<ArcEdge[]>(() => draft.graph.edges.map(edge => {
    const reverse = draft.graph.edges.some(other => other.source === edge.target && other.target === edge.source);
    return { ...edge, type: 'transition-arc', sourceHandle: 'source', targetHandle: 'target', selected: selection?.kind === 'edge' && selection.id === edge.id,
      data: { offsetIndex: reverse ? (edge.source < edge.target ? -1 : 1) : 0, showLabel: showLabels,
        title: edge.title || `${draft.stages.find(stage => stage.id === draft.graph.nodes.find(node => node.id === edge.source)?.stageId)?.title} → ${draft.stages.find(stage => stage.id === draft.graph.nodes.find(node => node.id === edge.target)?.stageId)?.title}` },
    };
  }), [draft, selection, showLabels]);
  const selectedNode = draft.graph.nodes.find(node => selection?.kind === 'node' && node.id === selection.id);
  const selectedStage = draft.stages.find(stage => stage.id === selectedNode?.stageId);
  const selectedEdge = draft.graph.edges.find(edge => selection?.kind === 'edge' && edge.id === selection.id);
  function update(graph: ProcessGraph) {
    const errors = graphErrors(graph);
    if (errors.length) { setError(errors.join(' ')); return; }
    setError(''); latest.current.onChange({ ...latest.current.draft, graph });
  }
  function candidate(connection: Connection, edgeId?: string): ProcessGraph {
    const graph = latest.current.draft.graph;
    const edge = { id: edgeId ?? crypto.randomUUID(), source: connection.source, target: connection.target, title: graph.edges.find(item => item.id === edgeId)?.title ?? '' };
    return { ...graph, edges: [...graph.edges.filter(item => item.id !== edgeId), edge] };
  }
  function connect(connection: Connection, edgeId?: string) {
    const next = candidate(connection, edgeId);
    if (graphErrors(next).length) { update(next); return; }
    update(next); setSelection({ kind: 'edge', id: next.edges.at(-1)!.id });
    setConnectingFrom(null); setConnectTarget('');
  }
  const outgoing = selectedNode ? draft.graph.edges.filter(edge => edge.source === selectedNode.id).length : 0;
  const incoming = selectedNode ? draft.graph.edges.filter(edge => edge.target === selectedNode.id).length : 0;
  return <div className="fe-graph-layout" role="tabpanel" aria-label="Бизнес-процесс">
    <div className="fe-graph-main">
      {error && <Alert className="lab-inline-alert" role="alert" type={Color.Danger} title={error} />}
      <div className="fe-canvas fe-flow" ref={surface}>
        {unit && <ReactFlow<StageNode, ArcEdge>
          nodes={nodes} edges={edges} nodeTypes={funnelStageNodeTypes} edgeTypes={funnelStageEdgeTypes}
          defaultViewport={draft.graph.viewport} minZoom={0.1} maxZoom={2.5} panOnDrag={[0, 1]} deleteKeyCode={null}
          onInit={setInstance}
          onNodesChange={changes => {
            const next = applyNodeChanges(changes, nodesRef.current);
            nodesRef.current = next; setNodes(next);
            if (changes.some(change => change.type === 'position' && change.dragging === false)) {
              const graph = latest.current.draft.graph;
              update({ ...graph, nodes: graph.nodes.map(node => {
                const moved = next.find(item => item.id === node.id);
                return moved ? { ...node, x: moved.position.x / unit, y: moved.position.y / unit } : node;
              }) });
            }
          }}
          onConnect={connection => connect(connection)}
          onReconnect={(edge, connection) => connect(connection, edge.id)}
          onConnectStart={() => { setConnecting(true); onPendingChange(true); setError(''); }}
          onConnectEnd={(_, state) => {
            setConnecting(false); onPendingChange(false);
            if (!state.isValid) setError('Связь не создана. Завершите её на входном порту другого этапа. Повторные связи и связь с самим собой недоступны.');
          }}
          onReconnectStart={() => { setConnecting(true); onPendingChange(true); }}
          onReconnectEnd={() => { setConnecting(false); onPendingChange(false); }}
          isValidConnection={connection => {
            const id = 'id' in connection ? connection.id : undefined;
            return !graphErrors(candidate({ source: connection.source, target: connection.target, sourceHandle: 'source', targetHandle: 'target' }, id)).length;
          }}
          onNodeClick={(_, node) => { setSelection({ kind: 'node', id: node.id }); setConnectingFrom(null); }}
          onEdgeClick={(_, edge) => { setSelection({ kind: 'edge', id: edge.id }); setConnectingFrom(null); }}
          onPaneClick={() => { setSelection(null); setConnectingFrom(null); }}
          onMoveEnd={(_, viewport) => {
            const graph = latest.current.draft.graph;
            if (JSON.stringify(graph.viewport) !== JSON.stringify(viewport)) update({ ...graph, viewport });
          }}
          ariaLabelConfig={{ 'node.a11yDescription.default': 'Нажмите Enter для выбора этапа. Перемещайте его стрелками.', 'edge.a11yDescription.default': 'Нажмите Enter для выбора связи.', 'controls.zoomIn.ariaLabel': 'Увеличить масштаб', 'controls.zoomOut.ariaLabel': 'Уменьшить масштаб', 'minimap.ariaLabel': 'Миникарта бизнес-процесса' }}
        >
          <Background variant={BackgroundVariant.Dots} gap={unit / 3} size={unit / 60} color="var(--line-basic-generic)" />
          <MiniMap pannable zoomable position="bottom-left" className="fe-minimap" nodeColor="var(--background-brand-medium-default)" maskColor="var(--background-basic-overlay)" />
          <Panel position="top-right"><div className="fe-flow-hint"><Text>{connecting ? 'Отпустите связь на левом порту этапа' : 'Потяните связь из правого порта в левый порт другого этапа. Перемещайте холст мышью.'}</Text></div></Panel>
          <Panel position="bottom-right"><div className="fe-flow-tools">
            <Button size={Size.Sm} type={Type.Ghost} iconOnly={Plus} aria-label="Увеличить масштаб" onClick={() => instance?.zoomIn()} />
            <Button size={Size.Sm} type={Type.Ghost} iconOnly={Minus} aria-label="Уменьшить масштаб" onClick={() => instance?.zoomOut()} />
            <Button size={Size.Sm} type={Type.Ghost} iconOnly={Focus} aria-label="Показать весь граф" onClick={() => instance?.fitView({ padding: 0.3 })} />
            <Button size={Size.Sm} type={showLabels ? Type.Fill : Type.Ghost} iconOnly={Waypoints} aria-label="Показать названия связей" aria-pressed={showLabels} onClick={() => setShowLabels(value => !value)} />
          </div></Panel>
        </ReactFlow>}
      </div>
    </div>
    <aside className="fe-panel" aria-label="Настройки выбранного элемента">
      {selectedStage ? <>
        <Text as="h2" variant="h4">Этап</Text>
        <div className="fe-row"><span className="fe-stage-dot" data-color={selectedStage.color ?? 'generic'} /><Text weight="bold">{selectedStage.title}</Text></div>
        <Text>Входящих связей — {incoming}. Исходящих — {outgoing}.</Text>
        <Button size={Size.Sm} type={Type.Outline} onClick={() => onEditStage(selectedStage)}>Название и цвет</Button>
        <div className="fe-panel-section"><Text weight="bold">Быстрые действия</Text>
          <Button size={Size.Sm} type={Type.Outline} onClick={() => { setConnectingFrom(selectedNode!.id); setConnectTarget(''); }}>Добавить связь</Button>
          <Button size={Size.Sm} color={Color.Danger} type={Type.Ghost} disabled={!incoming && !outgoing} onClick={() => setDeleting('stage-links')}>Сбросить связи этапа</Button>
        </div>
        {connectingFrom && <div className="fe-panel-section"><Choice label="Связать с этапом" value={connectTarget} options={draft.graph.nodes.filter(node => node.id !== connectingFrom).map(node => ({ value: node.id, label: draft.stages.find(stage => stage.id === node.stageId)!.title }))} onChange={setConnectTarget} /><Button size={Size.Sm} disabled={!connectTarget} onClick={() => connect({ source: connectingFrom, target: connectTarget, sourceHandle: 'source', targetHandle: 'target' })}>Создать связь</Button></div>}
      </> : selectedEdge ? <EdgeSettings key={JSON.stringify(selectedEdge)} edge={selectedEdge} draft={draft} onSave={edge => update({ ...draft.graph, edges: draft.graph.edges.map(item => item.id === edge.id ? edge : item) })} onDelete={() => setDeleting('edge')} /> : <>
        <Text as="h2" variant="h4">Настройки переходов</Text>
        <div className="fe-panel-empty"><Waypoints aria-hidden="true" /><Text>Выберите этап или связь на схеме, чтобы открыть настройки.</Text></div>
        <Text>Создайте переход, перетащив связь из правого порта в левый порт другого этапа. Связь также можно добавить через панель этапа.</Text>
      </>}
    </aside>
    {deleting && <Modal open size={Size.Md} title={deleting === 'edge' ? 'Удалить связь?' : 'Сбросить связи этапа?'} onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-row"><Button type={Type.Ghost} onClick={() => setDeleting(null)}>Отмена</Button><Button color={Color.Danger} onClick={() => {
      update({ ...draft.graph, edges: draft.graph.edges.filter(edge => deleting === 'edge' ? edge.id !== selectedEdge?.id : edge.source !== selectedNode?.id && edge.target !== selectedNode?.id) });
      if (deleting === 'edge') setSelection(null);
      setDeleting(null);
    }}>{deleting === 'edge' ? 'Удалить' : 'Сбросить связи'}</Button></div>}><Text>{deleting === 'edge' ? 'Выбранная связь будет удалена.' : `Все входящие и исходящие связи этапа «${selectedStage?.title}» будут удалены.`}</Text></Modal>}
  </div>;
}
function EdgeSettings({ edge, draft, onSave, onDelete }: { edge: ProcessEdge; draft: EditorDraft; onSave: (edge: ProcessEdge) => void; onDelete: () => void }) {
  const [title, setTitle] = useState(edge.title);
  const [source, setSource] = useState(edge.source);
  const [target, setTarget] = useState(edge.target);
  const options = draft.graph.nodes.map(node => ({ value: node.id, label: draft.stages.find(stage => stage.id === node.stageId)?.title ?? node.id }));
  return <form className="fe-stack" onSubmit={event => { event.preventDefault(); onSave({ ...edge, title: title.trim(), source, target }); }}>
    <Text as="h2" variant="h4">Переход</Text>
    <Text>Направление связи определяет, из какого этапа в какой ведёт переход.</Text>
    <Input label="Название связи" value={title} maxLength={100} onChange={event => setTitle(event.target.value)} />
    <Choice label="Из этапа" value={source} options={options} onChange={setSource} />
    <Choice label="В этап" value={target} options={options} onChange={setTarget} />
    <Button htmlType="submit" size={Size.Sm}>Применить</Button>
    <Button color={Color.Danger} type={Type.Outline} size={Size.Sm} onClick={onDelete}>Удалить переход</Button>
  </form>;
}
