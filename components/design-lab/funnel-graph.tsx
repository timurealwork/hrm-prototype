'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EdgeLabelRenderer, Handle, Panel, Position,
  ReactFlow, applyNodeChanges, getBezierPath, useNodeConnections, type Connection, type Edge, type EdgeProps,
  type Node, type NodeProps, type ReactFlowInstance,
} from '@xyflow/react';
import { AccordionBlock, alertController, BlockVariant, Button, Chips, Color, IconButton, Input, ListItem, Modal, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Flag, Waypoints } from 'lucide-react';
import { graphErrors, graphWarnings, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { ProcessEdge, ProcessGraph, StageDefinition } from '@/lib/hrm/model';
import {
  advanceFocusFitPlan,
  fitViewFrameFromMeasurements,
  type FitViewFrame,
  type FocusFitPlan,
  type FocusRequest,
  type ViewportRect,
} from '@/lib/automation/workspace-ui';
import { AutomationNode } from '@/components/design-system/automation-node';
import { EditorPanel } from '@/components/design-lab/canvas/editor-panel';
import { Choice } from './kit-field';
import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM, CanvasControls, CanvasGrid, CanvasMinimap } from '@/components/design-lab/canvas/canvas-controls';
import '@xyflow/react/dist/style.css';
import './canvas/canvas-surface.css';

type StageNode = Node<{ stage: StageDefinition; start: boolean; final: boolean; automationCount?: number }, 'stage'>;
type ArcEdge = Edge<{ offsetIndex: number; title: string; showLabel: boolean }, 'transition-arc'>;
type Selection = { kind: 'node' | 'edge'; id: string } | null;

function readViewportRect(element: Element | null): ViewportRect | null {
  if (!element || !(element instanceof HTMLElement)) return null;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height };
}

function StageNodeView({ id, data, selected }: NodeProps<StageNode>) {
  const connections = useNodeConnections();
  const color = data.stage.color ?? 'generic';
  const showMeta = Boolean(data.start || data.final || data.automationCount);
  return <AutomationNode
    title={data.stage.title}
    icon={Flag}
    selected={selected}
    actions={<span className="fe-stage-dot" data-color={color} title="Цвет этапа" />}
    meta={showMeta ? <>
      {data.start && <Chips asChild size={Size.Xs}><span>Старт</span></Chips>}
      {data.final && <Chips asChild size={Size.Xs}><span>Финал</span></Chips>}
      {!!data.automationCount && <Text variant={TextVariant.C2}>Автоматизаций: {data.automationCount}</Text>}
    </> : undefined}
    inputs={[{ id: 'target', title: 'Вход', handle: <Handle key="target" type="target" id="target" position={Position.Left} isConnectableStart={false} data-connected={connections.some(connection => connection.target === id)} aria-label={`Вход в этап ${data.stage.title}`} /> }]}
    outputs={[{ id: 'source', title: 'Выход', handle: <Handle key="source" type="source" id="source" position={Position.Right} data-connected={connections.some(connection => connection.source === id)} aria-label={`Выход из этапа ${data.stage.title}`} /> }]}
  />;
}

// Curves leave and enter horizontally to match the side ports. Reverse pairs bend apart.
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

function showGraphError(message: string) {
  alertController.show({ message, type: 'error', duration: 5000, closable: true });
}

export function FunnelGraph({ draft, onChange, onEditStage, onPendingChange }: {
  draft: EditorDraft; onChange: (next: EditorDraft) => void; onEditStage: (stage: StageDefinition) => void; onPendingChange: (pending: boolean) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<number | null>(null);
  const [instance, setInstance] = useState<ReactFlowInstance<StageNode, ArcEdge> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [deleting, setDeleting] = useState<'edge' | 'stage-links' | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [zoom, setZoom] = useState(draft.graph.viewport.zoom);
  const [connecting, setConnecting] = useState(false);
  const [connectTarget, setConnectTarget] = useState('');
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [hiddenWarningKey, setHiddenWarningKey] = useState<string | null>(null);
  const focusPlan = useRef<FocusFitPlan>({ deferred: null, consumedNonce: null });
  const focusToken = useRef(0);
  const latest = useRef({ draft, onChange });
  latest.current = { draft, onChange };
  useEffect(() => {
    const value = parseFloat(getComputedStyle(surface.current!).getPropertyValue('--generic-spacing-20'));
    if (Number.isFinite(value) && value > 0) setUnit(value);
  }, []);
  const measureFrame = (): FitViewFrame => {
    const canvasEl = surface.current;
    const empty: FitViewFrame = { ready: false, reason: 'insufficient-area', padding: { top: 0.2, right: 0.2, bottom: 0.2, left: 0.2 }, usableWidth: 0, usableHeight: 0 };
    if (!canvasEl) return empty;
    const canvas = readViewportRect(canvasEl);
    if (!canvas) return empty;
    const layout = canvasEl.parentElement;
    return fitViewFrameFromMeasurements({
      canvas,
      leftPanel: readViewportRect(layout?.querySelector('.bp-editor-panel-left') ?? null),
      rightPanel: readViewportRect(layout?.querySelector('.bp-editor-panel-right') ?? null),
    });
  };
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
  useEffect(() => {
    if (!instance || !focus) return;
    const incoming = focus;
    const token = ++focusToken.current;
    const handle = requestAnimationFrame(() => {
      if (token !== focusToken.current) return;
      const fresh = measureFrame();
      const decision = advanceFocusFitPlan(focusPlan.current, incoming, fresh.ready);
      focusPlan.current = decision.next;
      if (!decision.fitId || !fresh.ready) return;
      if (!latest.current.draft.graph.nodes.some(node => node.id === decision.fitId)) return;
      void instance.fitView({
        padding: fresh.padding,
        nodes: [{ id: decision.fitId }],
        maxZoom: 1,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160,
      });
    });
    return () => cancelAnimationFrame(handle);
  }, [focus, instance]);
  function update(graph: ProcessGraph) {
    const errors = graphErrors(graph);
    if (errors.length) { showGraphError(errors.join(' ')); return; }
    latest.current.onChange({ ...latest.current.draft, graph });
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
  function selectStage(id: string) {
    setSelection({ kind: 'node', id });
    setConnectingFrom(null);
    setFocus({ id, nonce: Date.now() });
  }
  function fitVisible() {
    const frame = measureFrame();
    if (!instance || !frame.ready) return;
    void instance.fitView({ padding: frame.padding });
  }
  const outgoing = selectedNode ? draft.graph.edges.filter(edge => edge.source === selectedNode.id).length : 0;
  const incoming = selectedNode ? draft.graph.edges.filter(edge => edge.target === selectedNode.id).length : 0;
  const stageOptions = draft.graph.nodes.map(node => ({ value: node.id, label: draft.stages.find(stage => stage.id === node.stageId)?.title ?? node.id }));
  const warnings = graphWarnings(draft);
  const warningKey = warnings.join('\n');
  const warningsHidden = hiddenWarningKey === warningKey;
  const labelToggle = showLabels ? 'Скрыть названия связей' : 'Показать названия связей';
  return <div className="fe-graph" role="tabpanel" aria-label="Бизнес-процесс">
    <div className="bp-editor-layout">
      <EditorPanel side="left" title="Этапы">
        <div className="fe-stage-sidebar">
          {warnings.length > 0 && (warningsHidden ? (
            <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} onClick={() => setHiddenWarningKey(null)}>
              Показать предупреждения ({warnings.length})
            </Button>
          ) : (
            <AccordionBlock
              className="fe-graph-warnings"
              size={Size.Xs}
              variant={BlockVariant.Secondary}
              defaultOpen
              title="Граф требует внимания"
              description={`Замечаний: ${warnings.length}`}
              titleProps={{ variant: TextVariant.B2, weight: TextWeight.Medium, color: TextColor.Warning }}
              headSlot={<Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} onClick={() => setHiddenWarningKey(warningKey)}>Скрыть</Button>}
            >
              {warnings.map((warning, index) => <Text key={`${index}:${warning}`} variant={TextVariant.B2} color={TextColor.Warning}>{warning}</Text>)}
            </AccordionBlock>
          ))}
          <div className="bp-editor-list">
            {draft.graph.nodes.map(node => {
              const stage = draft.stages.find(item => item.id === node.stageId);
              const title = stage?.title ?? 'Этап';
              return <ListItem
                key={node.id}
                className="bp-editor-choice"
                size={Size.Xs}
                title={title}
                selected={selection?.kind === 'node' && selection.id === node.id}
                leading={<span className="fe-stage-dot" data-color={stage?.color ?? 'generic'} aria-hidden="true" />}
                onClick={() => selectStage(node.id)}
              />;
            })}
          </div>
          <Text variant={TextVariant.C2} color={TextColor.Basic} shade={TextShade.Secondary}>
            {connecting ? 'Отпустите связь на левом порту этапа.' : 'Потяните связь из правого порта в левый порт другого этапа. Холст можно перемещать мышью.'}
          </Text>
        </div>
      </EditorPanel>
      <div className="bp-canvas lab-canvas-surface" ref={surface}>
        {unit && <ReactFlow<StageNode, ArcEdge>
          proOptions={{ hideAttribution: true }}
          nodes={nodes} edges={edges} nodeTypes={funnelStageNodeTypes} edgeTypes={funnelStageEdgeTypes}
          defaultViewport={draft.graph.viewport} minZoom={CANVAS_MIN_ZOOM} maxZoom={CANVAS_MAX_ZOOM} panOnDrag={[0, 1]} deleteKeyCode={null}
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
          onConnectStart={() => { setConnecting(true); onPendingChange(true); }}
          onConnectEnd={(_, state) => {
            setConnecting(false); onPendingChange(false);
            if (!state.isValid) showGraphError('Связь не создана. Завершите её на входном порту другого этапа. Повторные связи и связь с самим собой недоступны.');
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
          onMove={(_, viewport) => setZoom(viewport.zoom)}
          onMoveEnd={(_, viewport) => {
            const graph = latest.current.draft.graph;
            if (JSON.stringify(graph.viewport) !== JSON.stringify(viewport)) update({ ...graph, viewport });
          }}
          ariaLabelConfig={{ 'node.a11yDescription.default': 'Нажмите Enter для выбора этапа. Перемещайте его стрелками.', 'edge.a11yDescription.default': 'Нажмите Enter для выбора связи.', 'controls.zoomIn.ariaLabel': 'Увеличить масштаб', 'controls.zoomOut.ariaLabel': 'Уменьшить масштаб', 'minimap.ariaLabel': 'Миникарта бизнес-процесса' }}
        >
          <CanvasGrid />
          {showMap && <CanvasMinimap />}
          <Panel position="bottom-right">
            <CanvasControls
              zoom={zoom}
              showMap={showMap}
              onToggleMap={() => setShowMap(value => !value)}
              onZoomOut={() => instance?.zoomOut()}
              onZoomIn={() => instance?.zoomIn()}
              onFit={fitVisible}
              extraActions={<IconButton size={Size.Sm} type={Type.Flat} color={showLabels ? Color.Brand : Color.Secondary} icon={Waypoints} aria-label={labelToggle} title={labelToggle} aria-pressed={showLabels} onClick={() => setShowLabels(value => !value)} />}
            />
          </Panel>
        </ReactFlow>}
      </div>
      {(selectedStage || selectedEdge) && (
        <EditorPanel side="right" title={selectedEdge ? 'Переход' : 'Этап'}>
          {selectedStage ? <div className="fe-inspector">
            <div className="fe-inspector-fields">
              <div className="fe-row"><span className="fe-stage-dot" data-color={selectedStage.color ?? 'generic'} /><Text weight={TextWeight.Medium}>{selectedStage.title}</Text></div>
              <Text variant={TextVariant.B2}>Входящих связей — {incoming}. Исходящих — {outgoing}.</Text>
            </div>
            <div className="fe-inspector-fields">
              <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} onClick={() => onEditStage(selectedStage)}>Название и цвет</Button>
              <Button size={Size.Xs} type={Type.Ghost} color={Color.Secondary} onClick={() => { setConnectingFrom(selectedNode!.id); setConnectTarget(''); }}>Добавить связь</Button>
              <Button size={Size.Xs} type={Type.Ghost} color={Color.Danger} disabled={!incoming && !outgoing} onClick={() => setDeleting('stage-links')}>Сбросить связи этапа</Button>
            </div>
            {connectingFrom && <div className="fe-inspector-fields">
              <Choice label="Связать с этапом" size={Size.Sm} value={connectTarget} options={stageOptions.filter(option => option.value !== connectingFrom)} onChange={setConnectTarget} />
              <Button size={Size.Xs} type={Type.Fill} disabled={!connectTarget} onClick={() => connect({ source: connectingFrom, target: connectTarget, sourceHandle: 'source', targetHandle: 'target' })}>Создать связь</Button>
            </div>}
          </div> : selectedEdge ? <EdgeSettings key={JSON.stringify(selectedEdge)} edge={selectedEdge} options={stageOptions} onSave={edge => update({ ...draft.graph, edges: draft.graph.edges.map(item => item.id === edge.id ? edge : item) })} onDelete={() => setDeleting('edge')} /> : null}
        </EditorPanel>
      )}
    </div>
    {deleting && <Modal open size={Size.Md} title={deleting === 'edge' ? 'Удалить связь?' : 'Сбросить связи этапа?'} onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-modal-footer"><Button size={Size.Sm} type={Type.Flat} onClick={() => setDeleting(null)}>Отмена</Button><Button size={Size.Sm} color={Color.Danger} onClick={() => {
      update({ ...draft.graph, edges: draft.graph.edges.filter(edge => deleting === 'edge' ? edge.id !== selectedEdge?.id : edge.source !== selectedNode?.id && edge.target !== selectedNode?.id) });
      if (deleting === 'edge') setSelection(null);
      setDeleting(null);
    }}>{deleting === 'edge' ? 'Удалить' : 'Сбросить связи'}</Button></div>}><Text>{deleting === 'edge' ? 'Выбранная связь будет удалена.' : `Все входящие и исходящие связи этапа «${selectedStage?.title}» будут удалены.`}</Text></Modal>}
  </div>;
}
function EdgeSettings({ edge, options, onSave, onDelete }: { edge: ProcessEdge; options: { value: string; label: string }[]; onSave: (edge: ProcessEdge) => void; onDelete: () => void }) {
  const [title, setTitle] = useState(edge.title);
  const [source, setSource] = useState(edge.source);
  const [target, setTarget] = useState(edge.target);
  return <form className="fe-inspector" onSubmit={event => { event.preventDefault(); onSave({ ...edge, title: title.trim(), source, target }); }}>
    <Text variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Secondary}>Направление связи определяет, из какого этапа в какой ведёт переход.</Text>
    <div className="fe-inspector-fields">
      <Input size={Size.Sm} label="Название связи" value={title} maxLength={100} onChange={event => setTitle(event.target.value)} />
      <Choice label="Из этапа" size={Size.Sm} value={source} options={options} onChange={setSource} />
      <Choice label="В этап" size={Size.Sm} value={target} options={options} onChange={setTarget} />
      <Button htmlType="submit" size={Size.Xs} type={Type.Fill}>Применить</Button>
      <Button htmlType="button" size={Size.Xs} type={Type.Ghost} color={Color.Danger} onClick={onDelete}>Удалить переход</Button>
    </div>
  </form>;
}
