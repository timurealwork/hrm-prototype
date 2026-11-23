'use client';

import { showNotification } from '@/components/hrm/show-notification';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import {
  EdgeLabelRenderer, EdgeToolbar, Handle, Panel, Position,
  ReactFlow, applyNodeChanges, getBezierPath, useNodeConnections, useStore, useStoreApi, type Connection, type Edge, type EdgeProps,
  type Node, type NodeProps, type ReactFlowInstance, type XYPosition,
} from '@xyflow/react';
import { Button, Chips, Label, Color, Counter, CounterVariant, IconButton, Input, InputVariant, ListItem, Modal, Separator, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Tooltip, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, Plus, TriangleAlert, Trash2, Waypoints } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import { finalStageId, graphErrors, unreachableStages, stageTitleError, startStageId, toggleStageRole, type EditorDraft, type StageRole } from '@/lib/hrm/funnel-editor';
import type { ProcessEdge, ProcessGraph, StageDefinition } from '@/lib/hrm/model';
import { getForwardTransitionPath, getLowerTransitionPath, shiftCardsForStageInsertion } from '@/lib/hrm/transition-path';
import {
  advanceFocusFitPlan,
  fitViewFrameFromMeasurements,
  type FitViewFrame,
  type FocusFitPlan,
  type FocusRequest,
  type ViewportRect,
} from '@/lib/automation/workspace-ui';
import { AutomationNode } from '@/components/design-system/automation-node';
import { ColorPicker } from '@/components/design-system/color-picker';
import { EditorPanel } from '@/components/design-lab/canvas/editor-panel';
import { SettingsOrderList } from './settings-order-list';
import { Choice } from './kit-field';
import { stageAccent } from './kanban-column';
import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM, CanvasControls, CanvasGrid, CanvasHistoryControls, CanvasMinimap, type CanvasHistoryActions } from '@/components/design-lab/canvas/canvas-controls';
import '@xyflow/react/dist/style.css';
import './canvas/canvas-surface.css';

type StageNode = Node<{ stage: StageDefinition; accent: string; start: boolean; final: boolean; automationCount?: number }, 'stage'>;
type InsertStage = (edgeId: string, position: XYPosition, shifted: ReadonlyMap<string, XYPosition>) => string | undefined;
type ArcEdge = Edge<{ offsetIndex: number; title: string; showLabel: boolean; rejection?: boolean; lowerLane?: number; onInsert?: InsertStage }, 'transition-arc'>;
type Selection = { kind: 'node' | 'edge'; id: string } | null;
const stageRoles = {
  start: { title: 'Старт', color: Color.Positive },
  final: { title: 'Финал', color: Color.Brand },
  rejection: { title: 'Отказ', color: Color.Danger },
  archive: { title: 'Архив', color: Color.Warning },
};
const stageRoleOptions: StageRole[] = ['start', 'final', 'rejection', 'archive'];
const stageRoleSize = Size.Sm;

function StageNameHeading({ stage, stages, onRename }: {
  stage: StageDefinition; stages: StageDefinition[]; onRename: (title: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const error = editing === null ? undefined : stageTitleError({ ...stage, title: editing }, stages);

  function finish() {
    if (editing === null) return;
    if (error) {
      setSubmitted(true);
      return;
    }
    onRename(editing.trim());
    setEditing(null);
    setSubmitted(false);
  }

  return <>
    <Text as="h2" className="sr-only">{stage.title.trim() || 'Этап'}</Text>
    <Input variant={InputVariant.Clear} size={Size.Sm} clearable={false}
      className="fe-stage-heading-input" aria-label="Название этапа" aria-required="true" value={editing ?? stage.title} maxLength={100}
      error={submitted && !!error} hintError={submitted ? error : undefined}
      onChange={event => setEditing(event.currentTarget.value)} onBlur={finish} onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          finish();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          setEditing(null);
          setSubmitted(false);
        }
      }} />
  </>;
}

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
  return <AutomationNode
    title={data.stage.title}
    leading={<span className="lab-kanban-stage-icon" style={{ background: data.accent }} aria-hidden="true" />}
    selected={selected}
    actions={<>
      {data.start && <Label size={stageRoleSize} type={Type.Flat} color={stageRoles.start.color}>{stageRoles.start.title}</Label>}
      {data.final && <Label size={stageRoleSize} type={Type.Flat} color={stageRoles.final.color}>{stageRoles.final.title}</Label>}
      {data.stage.rejectionStage && <Label size={stageRoleSize} type={Type.Flat} color={stageRoles.rejection.color}>{stageRoles.rejection.title}</Label>}
      {data.stage.archiveStage && <Label size={stageRoleSize} type={Type.Flat} color={stageRoles.archive.color}>{stageRoles.archive.title}</Label>}
    </>}
    meta={data.automationCount ? <Text variant={TextVariant.C2}>Автоматизаций: {data.automationCount}</Text> : undefined}
    inputs={[{ id: 'target', title: 'I1', handle: <Handle key="target" type="target" id="target" position={Position.Left} isConnectable={!data.stage.archiveStage} isConnectableStart={false} data-connected={connections.some(connection => connection.target === id)} aria-label={`Вход в этап ${data.stage.title}`} /> }]}
    outputs={[{ id: 'source', title: 'O1', handle: <Handle key="source" type="source" id="source" position={Position.Right} isConnectable={!data.stage.archiveStage} data-connected={connections.some(connection => connection.source === id)} aria-label={`Выход из этапа ${data.stage.title}`} /> }]}
  />;
}

function TransitionArcEdge({ id, source, target, sourceX, sourceY, targetX, targetY, selected, data }: EdgeProps<ArcEdge>) {
  const store = useStoreApi<StageNode, ArcEdge>();
  const [hovered, setHovered] = useState(false);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(null);
  useEffect(() => () => { if (leaveTimer.current !== null) clearTimeout(leaveTimer.current); }, []);

  function showInsert() {
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    setHovered(true);
  }
  function hideInsert() {
    if (leaveTimer.current !== null) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => setHovered(false), 120);
  }
  const bypass = useStore<[string, number, number] | null>(({ nodeLookup }) => {
    if (targetX > sourceX) {
      const cards = [];
      for (const node of nodeLookup.values()) {
        if (node.id === source || node.id === target || node.hidden) continue;
        const { x, y } = node.internals.positionAbsolute;
        const { width, height } = node.measured;
        if (width && height && x < targetX && x + width > sourceX) cards.push({ x, y, width, height });
      }
      return getForwardTransitionPath({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, cards);
    }

    const left = Math.min(sourceX, targetX);
    const right = Math.max(sourceX, targetX);
    const top = Math.min(sourceY, targetY);
    const bottom = Math.max(sourceY, targetY);
    let obstacleTop = Infinity;
    for (const node of nodeLookup.values()) {
      if (node.id === source || node.id === target || node.hidden) continue;
      const { x, y } = node.internals.positionAbsolute;
      const width = node.measured.width ?? 0;
      const height = node.measured.height ?? 0;
      if (!width || !height || x + width <= left || x >= right || y + height < top || y > bottom) continue;
      obstacleTop = Math.min(obstacleTop, y);
    }
    if (!Number.isFinite(obstacleTop)) return null;
    const sourceTop = nodeLookup.get(source)?.internals.positionAbsolute.y ?? sourceY;
    const targetTop = nodeLookup.get(target)?.internals.positionAbsolute.y ?? targetY;
    const lane = Math.min(sourceTop, targetTop, obstacleTop) - 24 - (data?.offsetIndex ?? 0) * 8;
    const exit = sourceX + 24;
    const entry = targetX - 24;
    const rounding = Math.sign(entry - exit) * Math.min(18, Math.abs(entry - exit) / 4);
    const arcStart = exit + rounding;
    const arcEnd = entry - rounding;
    const middle = (arcStart + arcEnd) / 2;
    const apex = lane - Math.min(40, Math.abs(arcEnd - arcStart) / 5);
    const tangent = (arcEnd - arcStart) / 6;
    const path = [
      `M ${sourceX},${sourceY}`,
      `C ${exit},${sourceY} ${exit},${lane} ${arcStart},${lane}`,
      `C ${arcStart + tangent},${lane} ${middle - tangent},${apex} ${middle},${apex}`,
      `C ${middle + tangent},${apex} ${arcEnd - tangent},${lane} ${arcEnd},${lane}`,
      `C ${entry},${lane} ${entry},${targetY} ${targetX},${targetY}`,
    ].join(' ');
    return [path, middle, apex];
  }, (previous, next) => previous?.[0] === next?.[0]);
  const lower = data?.lowerLane === undefined ? undefined : getLowerTransitionPath({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, data.lowerLane);
  const [path, labelX, labelY] = lower ?? bypass ?? getBezierPath({
    sourceX, sourceY, targetX, targetY,
    sourcePosition: Position.Right, targetPosition: Position.Left,
    curvature: 0.25 + (data?.offsetIndex ?? 0) * 0.1,
  });
  const insertVisible = !!data?.onInsert && (hovered || selected);
  function insertStage() {
    const { nodeLookup } = store.getState();
    const sourceNode = nodeLookup.get(source);
    const targetNode = nodeLookup.get(target);
    const width = sourceNode?.measured.width ?? 0;
    const height = Math.max(sourceNode?.measured.height ?? 0, targetNode?.measured.height ?? 0);
    const from = sourceNode?.internals.positionAbsolute ?? { x: sourceX, y: sourceY };
    const to = targetNode?.internals.positionAbsolute ?? { x: targetX, y: targetY };
    const axis = Math.abs(to.y - from.y) > Math.abs(to.x - from.x) ? 'y' : 'x';
    const x = axis === 'y' ? (from.x + to.x) / 2 : labelX - width / 2;
    const y = axis === 'y' ? (from.y + to.y) / 2 : labelY - (sourceY - from.y);
    const cards = [...nodeLookup.values()].flatMap(node => {
      const { width, height } = node.measured;
      if (node.hidden || !width || !height) return [];
      return [{ id: node.id, ...node.internals.positionAbsolute, width, height }];
    });
    data?.onInsert?.(id, { x, y }, shiftCardsForStageInsertion({ x, y, width, height }, cards, axis));
  }
  const markerId = `transition-arrow-${id}`.replace(/[^a-zA-Z0-9_-]/g, '-');
  return <g className="fe-flow-arc" data-rejection={data?.rejection || undefined} data-selected={selected} data-hovered={hovered || undefined}
    onPointerEnter={showInsert} onPointerLeave={hideInsert}>
    <defs><marker id={markerId} markerWidth="8" markerHeight="8" viewBox="0 0 8 8" refX="7" refY="4" orient="auto-start-reverse"><path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" /></marker></defs>
    <path d={path} className="react-flow__edge-interaction fe-flow-arc-hit" />
    <path id={id} d={path} className="react-flow__edge-path fe-flow-arc-line" markerEnd={`url(#${markerId})`} />
    {data?.showLabel && data.title && <EdgeLabelRenderer>
      <div className="fe-flow-edge-label" style={{ transform: `translate(${labelX}px, ${labelY - (insertVisible ? 20 : 6)}px) translate(-50%, -100%)` }}>
        {data.title}
      </div>
    </EdgeLabelRenderer>}
    {data?.onInsert && <EdgeToolbar edgeId={id} x={labelX} y={labelY} isVisible className="fe-flow-edge-toolbar nopan nodrag"
      data-visible={insertVisible} inert={!insertVisible} style={{ pointerEvents: insertVisible ? 'all' : 'none' }}
      onPointerEnter={showInsert} onPointerLeave={hideInsert}>
      <Button className="fe-flow-edge-insert" iconOnly={Plus} size={Size.Xs} scaling={false} type={selected ? Type.Fill : Type.Flat}
        color={selected ? Color.Brand : Color.Secondary} data-selected={selected} data-no-press
        aria-label="Добавить этап в связь" title="Добавить этап в связь" onPointerDown={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); insertStage(); }} />
    </EdgeToolbar>}
  </g>;
}
export const funnelStageNodeTypes = { stage: StageNodeView };
export const funnelStageEdgeTypes = { 'transition-arc': TransitionArcEdge };

function UnreachableStagesHint() {
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen}>
    <Tooltip.Trigger
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={event => event.preventDefault()}
    >
      <span className="fe-graph-warning-hint" role="img" tabIndex={0} aria-label="Почему этапы недостижимы">
        <TriangleAlert size={16} strokeWidth={1.75} aria-hidden="true" />
      </span>
    </Tooltip.Trigger>
    <Tooltip.Content title="До этих этапов нет пути от старта." side="right" />
  </Tooltip>;
}

export function FunnelGraph({ draft, leadCounts, onChange, onAddStage, onInsertStage, onDeleteStage, onDeleteStageImmediately, onPendingChange, shortcutsBlocked, historyActions }: {
  draft: EditorDraft; leadCounts: Record<string, number>; onChange: (next: EditorDraft) => void;
  onAddStage: () => string; onDeleteStage: (id: string) => void; onPendingChange: (pending: boolean) => void;
  onInsertStage: InsertStage;
  onDeleteStageImmediately: (id: string) => void; shortcutsBlocked: boolean; historyActions: CanvasHistoryActions;
}) {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const stageList = useRef<HTMLDivElement>(null);
  const [sidebarOrder, setSidebarOrder] = useState<string[]>([]);
  const [unit, setUnit] = useState<number | null>(null);
  const [instance, setInstance] = useState<ReactFlowInstance<StageNode, ArcEdge> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [deleting, setDeleting] = useState<'edge' | 'stage-links' | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [zoom, setZoom] = useState(draft.graph.viewport.zoom);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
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
  const stageAccents = useMemo(() => new Map(draft.stages.map((stage, index) =>
    [stage.id, stageAccent(stage.color, index)]
  )), [draft.stages]);
  const startId = startStageId(draft);
  const finalId = finalStageId(draft);
  const nodesFromState = useMemo<StageNode[]>(() => unit ? draft.graph.nodes.map(node => ({
    id: node.id, type: 'stage', position: { x: node.x * unit, y: node.y * unit },
    selected: selection?.kind === 'node' && selection.id === node.id,
    data: {
      stage: draft.stages.find(stage => stage.id === node.stageId)!,
      accent: stageAccents.get(node.stageId) ?? stageAccent('generic', 0),
      start: node.stageId === startId,
      final: node.stageId === finalId,
    },
  })) : [], [draft.graph.nodes, draft.stages, stageAccents, startId, finalId, unit, selection]);
  const [nodes, setNodes] = useState<StageNode[]>([]);
  const nodesRef = useRef(nodes);
  useEffect(() => { nodesRef.current = nodesFromState; setNodes(nodesFromState); }, [nodesFromState]);
  const ordinaryNodeIds = useMemo(() => new Set(draft.graph.nodes.filter(node => draft.stages.some(stage => stage.id === node.stageId && !stage.archiveStage)).map(node => node.id)), [draft.graph.nodes, draft.stages]);
  const ordinaryEdges = useMemo(() => draft.graph.edges.filter(edge => ordinaryNodeIds.has(edge.source) && ordinaryNodeIds.has(edge.target)), [draft.graph.edges, ordinaryNodeIds]);
  const edges = useMemo<ArcEdge[]>(() => ordinaryEdges.map(edge => {
    const reverse = ordinaryEdges.some(other => other.source === edge.target && other.target === edge.source);
    return { ...edge, type: 'transition-arc', sourceHandle: 'source', targetHandle: 'target', selected: selection?.kind === 'edge' && selection.id === edge.id,
      data: { offsetIndex: reverse ? (edge.source < edge.target ? -1 : 1) : 0, showLabel: showLabels, lowerLane: edge.lowerLane,
        rejection: draft.stages.some(stage => stage.rejectionStage && stage.id === draft.graph.nodes.find(node => node.id === edge.target)?.stageId),
        title: edge.title?.trim() ?? '',
        onInsert: !unit || shortcutsBlocked ? undefined : (edgeId, position, shifted) => {
          const id = onInsertStage(edgeId, { x: position.x / unit, y: position.y / unit },
            new Map(Array.from(shifted, ([nodeId, { x, y }]) => [nodeId, { x: x / unit, y: y / unit }])));
          if (id) selectStage(id);
          return id;
        } },
    };
  }), [ordinaryEdges, draft.graph.nodes, draft.stages, selection, showLabels, shortcutsBlocked, onInsertStage, unit]);
  const selectedNode = draft.graph.nodes.find(node => selection?.kind === 'node' && node.id === selection.id);
  const selectedStage = draft.stages.find(stage => stage.id === selectedNode?.stageId);
  const selectedRole = !selectedStage ? undefined
    : selectedStage.archiveStage ? 'archive'
    : selectedStage.rejectionStage ? 'rejection'
    : selectedStage.id === startId ? 'start'
    : selectedStage.id === finalId ? 'final' : undefined;
  const selectedEdge = ordinaryEdges.find(edge => selection?.kind === 'edge' && edge.id === selection.id);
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
    if (errors.length) { showNotification(errors.join(' '), 'error'); return; }
    latest.current.onChange({ ...latest.current.draft, graph });
  }
  const onEditorKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const editor = root.current;
    const target = event.target;
    if (!editor || editor.closest('[hidden]') || shortcutsBlocked || deleting || event.defaultPrevented || event.isComposing || event.repeat || event.altKey) return;
    if (target instanceof Element) {
      if (target !== document.body && !editor.contains(target)) return;
      if (target.closest('input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])')) return;
    }
    if (document.querySelector('[role="dialog"][data-state="open"]')) return;

    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (command && (key === 'z' || key === 'y')) {
      const redo = key === 'y' || event.shiftKey;
      if (redo ? !historyActions.canRedo : !historyActions.canUndo) return;
      event.preventDefault();
      if (redo) historyActions.onRedo();
      else historyActions.onUndo();
    } else if (!command && key === 'delete' && (selectedStage || selectedEdge)) {
      event.preventDefault();
      if (selectedStage) onDeleteStageImmediately(selectedStage.id);
      else update({ ...draft.graph, edges: draft.graph.edges.filter(edge => edge.id !== selectedEdge?.id) });
      setSelection(null);
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onEditorKeyDown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
  function candidate(connection: Connection, edgeId?: string): ProcessGraph {
    const graph = latest.current.draft.graph;
    const edge = { id: edgeId ?? crypto.randomUUID(), source: connection.source, target: connection.target, title: graph.edges.find(item => item.id === edgeId)?.title ?? '' };
    return { ...graph, edges: [...graph.edges.filter(item => item.id !== edgeId), edge] };
  }
  function connect(connection: Connection, edgeId?: string) {
    if (!ordinaryNodeIds.has(connection.source) || !ordinaryNodeIds.has(connection.target)) return;
    const next = candidate(connection, edgeId);
    if (graphErrors(next).length) { update(next); return; }
    update(next); setSelection({ kind: 'edge', id: next.edges.at(-1)!.id });

  }
  function selectStage(id: string) {
    setSelection({ kind: 'node', id });
    setFocus({ id, nonce: Date.now() });
  }
  function addStage() {
    const id = onAddStage();
    setSelection(null);
    setFocus({ id, nonce: Date.now() });
    requestAnimationFrame(() => stageList.current?.querySelector('[data-settings-item]:last-child')?.scrollIntoView({ block: 'nearest' }));
  }
  function fitVisible() {
    const frame = measureFrame();
    if (!instance || !frame.ready) return;
    void instance.fitView({ padding: frame.padding });
  }
  const hasStageLinks = selectedNode && draft.graph.edges.some(edge => edge.source === selectedNode.id || edge.target === selectedNode.id);
  const stageOptions = draft.graph.nodes.filter(node => ordinaryNodeIds.has(node.id)).map(node => ({ value: node.id, label: draft.stages.find(stage => stage.id === node.stageId)?.title ?? node.id }));
  const warnings = unreachableStages(draft);
  const sidebarNodes = new Map(draft.graph.nodes.map(node => [node.id, node]));
  const sidebarStages = new Map(draft.stages.map(stage => [stage.id, stage]));
  const sidebarItems = Array.from(new Set([...sidebarOrder, ...sidebarNodes.keys()])).flatMap(id => {
    const node = sidebarNodes.get(id);
    return node ? [{ id, label: sidebarStages.get(node.stageId)?.title ?? 'Этап' }] : [];
  });
  const labelToggle = showLabels ? 'Скрыть названия связей' : 'Показать названия связей';
  return <div ref={root} className="fe-graph" role="tabpanel" aria-label="Бизнес-процесс">
    <div className="bp-editor-layout">
      <CanvasHistoryControls {...historyActions} canUndo={historyActions.canUndo && !shortcutsBlocked} canRedo={historyActions.canRedo && !shortcutsBlocked} />
      <EditorPanel side="left" title="Этапы" footer={
        <div className="fe-stage-footer">
          {warnings.length > 0 && (
            <Collapsible.Root className="fe-graph-warning">
              <Separator aria-hidden="true" />
              <div className="fe-graph-warning-header">
                <Collapsible.Trigger type="button" className="fe-graph-warning-title">
                  <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
                  <Text variant={TextVariant.B2} weight={TextWeight.Medium} color={TextColor.Basic} shade={TextShade.Primary}>
                    Недостижимые этапы
                  </Text>
                  <Counter className="lab-preset-counter" size={Size.Sm} count={warnings.length} variant={CounterVariant.Neutral} />
                </Collapsible.Trigger>
                <UnreachableStagesHint />
              </div>
              <Collapsible.Content className="fe-graph-warning-list">
                {warnings.map(({ nodeId, title }) => (
                  <ListItem key={nodeId} size={Size.Xs} className="fe-graph-warning-item"
                    selected={selection?.kind === 'node' && selection.id === nodeId}
                    onClick={() => selectStage(nodeId)}>
                    <Text variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Complementary} overflow="truncate">{title}</Text>
                  </ListItem>
                ))}
              </Collapsible.Content>
            </Collapsible.Root>
          )}
          <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={addStage}>Добавить</Button>
        </div>
      }>
        <div className="fe-stage-sidebar" ref={stageList}>
          <SettingsOrderList label="Этапы" items={sidebarItems} onReorder={setSidebarOrder} renderItem={({ id, label }, grip) => {
            const node = sidebarNodes.get(id)!;
            const stage = sidebarStages.get(node.stageId);
            const role = stage?.archiveStage ? stageRoles.archive
              : stage?.rejectionStage ? stageRoles.rejection
              : node.stageId === startId ? stageRoles.start
              : node.stageId === finalId ? stageRoles.final : undefined;
            const count = leadCounts[node.stageId] ?? 0;
            const selected = selection?.kind === 'node' && selection.id === node.id;
            return <ListItem asChild size={Size.Xs} aria-pressed={undefined}>
              <div className="bp-editor-choice" data-state={selected ? 'checked' : undefined}>
                {grip}
                <button type="button" className="fe-stage-select" aria-pressed={selected} title={label} onClick={() => selectStage(node.id)}>
                  <span className="lab-kanban-stage-icon" style={{ background: stageAccents.get(node.stageId) }} aria-hidden="true" />
                  <span className="fe-stage-list-title">{label}</span>
                  <span className="fe-stage-list-suffix">
                    {role && <Label className="fe-stage-list-role" size={stageRoleSize} type={Type.Flat} color={role.color}>{role.title}</Label>}
                    <Counter className="lab-preset-counter" size={Size.Sm} variant={CounterVariant.Neutral} count={count} title={`Лидов: ${count}`} />
                  </span>
                </button>
              </div>
            </ListItem>;
          }} />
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
          onConnectStart={() => { onPendingChange(true); }}
          onConnectEnd={(_, state) => {
            onPendingChange(false);
            if (!state.isValid) showNotification('Связь не создана. Завершите её на входном порту другого этапа. Повторные связи и связь с самим собой недоступны.', 'error');
          }}
          onReconnectStart={() => { onPendingChange(true); }}
          onReconnectEnd={() => { onPendingChange(false); }}
          isValidConnection={connection => {
            const id = 'id' in connection ? connection.id : undefined;
            return ordinaryNodeIds.has(connection.source) && ordinaryNodeIds.has(connection.target) &&
              !graphErrors(candidate({ source: connection.source, target: connection.target, sourceHandle: 'source', targetHandle: 'target' }, id)).length;
          }}
          onNodeClick={(_, node) => { setSelection({ kind: 'node', id: node.id });  }}
          onEdgeClick={(_, edge) => { setSelection({ kind: 'edge', id: edge.id });  }}
          onPaneClick={() => { setSelection(null);  }}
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
        <EditorPanel side="right" title={selectedEdge ? 'Переход' : selectedStage?.title.trim() || 'Этап'}
          heading={selectedStage && <StageNameHeading key={selectedStage.id} stage={selectedStage} stages={draft.stages} onRename={title => {
            const { draft, onChange } = latest.current;
            onChange({ ...draft, stages: draft.stages.map(stage => stage.id === selectedStage.id ? { ...stage, title } : stage) });
          }} />}
          actions={selectedStage ? <IconButton className="fe-delete-stage" icon={Trash2} size={Size.Sm} type={Type.Flat} color={Color.Danger}
            aria-label="Удалить этап" title="Удалить этап" onClick={() => onDeleteStage(selectedStage.id)} />
            : <IconButton icon={Trash2} size={Size.Sm} type={Type.Ghost} color={Color.Danger}
              aria-label="Удалить переход" title="Удалить переход" onClick={() => setDeleting('edge')} />}
          footer={selectedStage && <Button size={Size.Sm} type={Type.Flat} color={Color.Danger}
            disabled={!hasStageLinks} onClick={() => setDeleting('stage-links')}>Сбросить связи этапа</Button>}
          leading={selectedStage && <span className="lab-kanban-stage-icon" style={{ background: stageAccents.get(selectedStage.id) }} aria-hidden="true" />}>
          {selectedStage ? <div className="fe-inspector">
            <section className="fe-inspector-section">
              <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Medium} shade={TextShade.Primary}>Роль этапа</Text>
              <div className="fe-row fe-stage-roles" role="group" aria-label="Роль этапа">
                {stageRoleOptions.map(role => (
                  <Chips key={role} className="fe-stage-role-chip" size={stageRoleSize} selected={selectedRole === role}
                    onClick={() => onChange(toggleStageRole(draft, selectedStage.id, role))}>
                    <Label className="fe-stage-role-chip-label" size={stageRoleSize} type={Type.Flat} color={stageRoles[role].color}>{stageRoles[role].title}</Label>
                  </Chips>
                ))}
              </div>
              {selectedStage.archiveStage && <Text variant={TextVariant.B3} shade={TextShade.Secondary}>
                Лида можно перевести сюда с любого этапа через смену статуса.
              </Text>}
            </section>
            <section className="fe-inspector-section">
              <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Medium} shade={TextShade.Primary}>Цвет этапа</Text>
              <ColorPicker key={selectedStage.id} label="Цвет этапа" value={selectedStage.color} resolvedColor={stageAccents.get(selectedStage.id)}
                onValueChange={color => {
                  const { draft, onChange } = latest.current;
                  onChange({ ...draft, stages: draft.stages.map(stage => stage.id === selectedStage.id ? { ...stage, color } : stage) });
                }} />
            </section>
          </div> : selectedEdge ? <EdgeSettings key={JSON.stringify(selectedEdge)} edge={selectedEdge} options={stageOptions} onSave={edge => update({ ...draft.graph, edges: draft.graph.edges.map(item => item.id === edge.id ? edge : item) })} /> : null}
        </EditorPanel>
      )}
    </div>
    {deleting && <Modal open size={Size.Sm} title={deleting === 'edge' ? 'Удалить связь?' : 'Сбросить связи этапа?'} onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-modal-footer"><Button size={Size.Sm} type={Type.Flat} onClick={() => setDeleting(null)}>Отмена</Button><Button size={Size.Sm} color={Color.Danger} onClick={() => {
      update({ ...draft.graph, edges: draft.graph.edges.filter(edge => deleting === 'edge' ? edge.id !== selectedEdge?.id : edge.source !== selectedNode?.id && edge.target !== selectedNode?.id) });
      if (deleting === 'edge') setSelection(null);
      setDeleting(null);
    }}>{deleting === 'edge' ? 'Удалить' : 'Сбросить связи'}</Button></div>}><Text>{deleting === 'edge' ? 'Выбранная связь будет удалена.' : `Все входящие и исходящие связи этапа «${selectedStage?.title}» будут удалены.`}</Text></Modal>}
  </div>;
}
function EdgeSettings({ edge, options, onSave }: { edge: ProcessEdge; options: { value: string; label: string }[]; onSave: (edge: ProcessEdge) => void }) {
  const [title, setTitle] = useState(edge.title);
  const [source, setSource] = useState(edge.source);
  const [target, setTarget] = useState(edge.target);
  return <form className="fe-inspector fe-edge-settings" onSubmit={event => { event.preventDefault(); onSave({ ...edge, title: title.trim(), source, target }); }}>
    <div className="fe-inspector-fields">
      <Input size={Size.Sm} label="Название связи" value={title} maxLength={100} onChange={event => setTitle(event.target.value)} />
      <Choice label="Из этапа" size={Size.Sm} value={source} options={options} onChange={setSource} />
      <Choice label="В этап" size={Size.Sm} value={target} options={options} onChange={setTarget} />
    </div>
    <div className="fe-edge-settings-footer">
      <Button htmlType="submit" size={Size.Sm} type={Type.Fill}>Применить</Button>
    </div>
  </form>;
}
