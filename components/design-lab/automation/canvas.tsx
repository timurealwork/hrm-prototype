'use client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  applyNodeChanges,
  useNodesInitialized,
  useUpdateNodeInternals,
  useNodeConnections,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import { Button, Color, IconButton, Separator, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import {
  CirclePlay,
  CircleStop,
  GitBranch,
  GitFork,
  GitMerge,
  Clock,
  ShieldCheck,
  Zap,
  ArrowDownToLine,
  Workflow,
  UserRound,
  ListFilter,
  Plus,
  Minus,
  Focus,
  Map,
} from 'lucide-react';
import {
  blockCatalog,
  eventOptions,
  actionOptions,
  ports,
  inputPorts,
  defaultOutputPorts,
  outputBranch,
  type Automation,
  type AutomationNode,
  type BlockKind,
  type Issue,
  type ProcessField,
} from '@/lib/automation/model';
import { connectionIssue } from '@/lib/automation/validate';
import { joinProgress, type Simulation } from '@/lib/automation/runtime';
import { fieldWaitDescription } from '@/lib/automation/field-wait';
import { addNodePort, canAddPort, portLabel, type PortDirection } from '@/lib/automation/ports';
import { AutomationNodeActions } from '@/components/design-system/automation-node-actions';
import { AutomationNode as AutomationNodeView } from '@/components/design-system/automation-node';
import { readableFieldLabel } from './editor-field';
import {
  advanceFocusFitPlan,
  defaultFitPadding,
  fitViewFrameFromMeasurements,
  type DeleteIntent,
  type FitViewFrame,
  type FocusFitPlan,
  type ViewportRect,
} from '@/lib/automation/workspace-ui';
import type { StageDefinition } from '@/lib/hrm/model';
import '@xyflow/react/dist/style.css';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 2.5;

function readViewportRect(element: Element | null): ViewportRect | null {
  if (!element || !(element instanceof HTMLElement)) return null;
  const style = getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
  };
}

export const blockIcons = {
  lead: UserRound,
  'lead-created': Zap, 'field-changed': Zap, 'stage-changed': Zap,
  'assign-owner': Workflow, notify: Workflow, task: Workflow, 'set-field': Workflow, 'wait-field': Clock,
  automation: Zap,
  start: CirclePlay,
  end: CircleStop,
  trigger: Zap,
  action: Workflow,
  condition: GitBranch,
  switch: ListFilter,
  wait: Clock,
  approval: ShieldCheck,
  'stage-transition': ArrowDownToLine,
  'parallel-split': GitFork,
  'parallel-join': GitMerge,
};
export type Selected = { kind: 'node' | 'edge'; id: string } | null;
type FlowNode = Node<
  { block: AutomationNode; triggers: string[]; actions: string[]; summary: string; issue: boolean; state: string; locked: boolean; onDelete: () => void; onAddPort: (direction: PortDirection) => void },
  'block'
>;
function BlockView({ id, data, selected }: NodeProps<FlowNode>) {
  const connections = useNodeConnections();
  const outputs = ports(data.block);
  const inputs = inputPorts(data.block);
  const hasPorts = inputs.length > 0 || outputs.length > 0;
  const signature = [...inputs, ...outputs].map(port => port.id).join(',') + hasPorts;
  const update = useUpdateNodeInternals();
  useEffect(() => { update(id); }, [id, signature, update]);
  const Icon = blockIcons[data.block.kind];
  return <AutomationNodeView
    title={data.block.title || blockCatalog[data.block.kind].title}
    description={data.triggers[0] || data.actions[0] || data.summary || data.block.description}
    icon={Icon}
    selected={selected}
    issue={data.issue}
    state={data.state}
    showPorts={hasPorts}
    locked={data.locked}
    onAddInput={canAddPort(data.block, 'input') ? () => data.onAddPort('input') : undefined}
    onAddOutput={canAddPort(data.block, 'output') ? () => data.onAddPort('output') : undefined}
    actions={<AutomationNodeActions disabled={data.locked} onDelete={data.onDelete} />}
    inputs={inputs.map((port, index) => ({ ...port, handle: <Handle key={port.id} type="target" position={Position.Left} id={port.id} data-connected={connections.some(connection => connection.target === id && connection.targetHandle === port.id)} aria-label={`Вход ${portLabel('input', index)} · ${port.title}`} /> }))}
    outputs={outputs.map((port, index) => {
      const route = port.branch ? defaultOutputPorts(data.block).find(branch => branch.id === outputBranch(data.block, port.id))?.title : undefined;
      const title = route ? `${port.title} · ${route}` : port.title;
      return { ...port, title, handle: <Handle key={port.id} type="source" position={Position.Right} id={port.id} data-connected={connections.some(connection => connection.source === id && connection.sourceHandle === port.id)} aria-label={`Выход ${portLabel('output', index)} · ${title}`} /> };
    })}
  />;
}
const nodeTypes = { block: BlockView };

function FitOnRequest({
  instance,
  request,
  blocks,
  frame,
}: {
  instance: ReactFlowInstance<FlowNode> | null;
  request: number;
  blocks: AutomationNode[];
  frame: FitViewFrame;
}) {
  const initialized = useNodesInitialized();
  const fitted = useRef(0);
  useEffect(() => {
    if (!instance || !initialized || !frame.ready || request === fitted.current) return;
    const handle = requestAnimationFrame(() => {
      if (!blocks.every(({ id }) => instance.getNode(id)?.measured?.height)) return;
      fitted.current = request;
      void instance.fitView({ padding: frame.padding });
    });
    return () => cancelAnimationFrame(handle);
  }, [blocks, frame, initialized, instance, request]);
  return null;
}

function applySafeFit(
  instance: ReactFlowInstance<FlowNode> | null | undefined,
  frame: FitViewFrame,
  options?: { nodes?: { id: string }[]; maxZoom?: number; duration?: number },
) {
  if (!instance || !frame.ready) return;
  void instance.fitView({ padding: frame.padding, ...options });
}

export function AutomationCanvas({
  process,
  onChange,
  selected,
  onSelect,
  issues,
  run,
  locked,
  focus,
  fitRequest,
  onError,
  onConnecting,
  onAdd,
  onRequestDelete,
  panels,
  stages,
  fields,
}: {
  process: Automation;
  onChange: (process: Automation) => void;
  selected: Selected;
  onSelect: (selected: Selected) => void;
  issues: Issue[];
  run: Simulation | null;
  locked: boolean;
  focus: { id: string; nonce: number } | null;
  fitRequest: number;
  onError: (error: string) => void;
  onConnecting: (value: boolean) => void;
  onAdd: (kind: BlockKind, position: { x: number; y: number }) => void;
  onRequestDelete: (intent: DeleteIntent) => void;
  panels?: { left?: boolean; right?: boolean };
  stages: StageDefinition[];
  fields: ProcessField[];
}) {
  const [instance, setInstance] = useState<ReactFlowInstance<FlowNode> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [showMap, setShowMap] = useState(false);
  const [zoom, setZoom] = useState(process.viewport.zoom);
  const [fitFrame, setFitFrame] = useState<FitViewFrame>(() => ({
    ready: true,
    padding: defaultFitPadding(),
    usableWidth: Number.POSITIVE_INFINITY,
    usableHeight: Number.POSITIVE_INFINITY,
  }));
  const latest = useRef({ process, onChange, onRequestDelete });
  latest.current = { process, onChange, onRequestDelete };
  const focusPlan = useRef<FocusFitPlan>({ deferred: null, consumedNonce: null });
  const focusFitToken = useRef(0);
  const measureFrame = () => {
    const canvasEl = root.current;
    if (!canvasEl) {
      return {
        ready: false as const,
        reason: 'insufficient-area' as const,
        padding: defaultFitPadding(),
        usableWidth: 0,
        usableHeight: 0,
      };
    }
    const layout = canvasEl.parentElement;
    const canvas = readViewportRect(canvasEl);
    if (!canvas) {
      return {
        ready: false as const,
        reason: 'insufficient-area' as const,
        padding: defaultFitPadding(),
        usableWidth: 0,
        usableHeight: 0,
      };
    }
    const leftPanel = readViewportRect(layout?.querySelector('.bp-editor-panel-left') ?? null);
    const rightPanel = readViewportRect(layout?.querySelector('.bp-editor-panel-right') ?? null);
    return fitViewFrameFromMeasurements({ canvas, leftPanel, rightPanel });
  };
  useLayoutEffect(() => {
    const canvasEl = root.current;
    if (!canvasEl) return;
    const layout = canvasEl.parentElement;
    const measure = () => setFitFrame(measureFrame());
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvasEl);
    if (layout) observer.observe(layout);
    const leftPanel = layout?.querySelector('.bp-editor-panel-left');
    const rightPanel = layout?.querySelector('.bp-editor-panel-right');
    if (leftPanel) observer.observe(leftPanel);
    if (rightPanel) observer.observe(rightPanel);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [panels?.left, panels?.right]);
  const projected = useMemo<FlowNode[]>(
    () =>
      process.nodes.map((block) => ({
        id: block.id,
        type: 'block',
        position: block.position,
        selected: selected?.kind === 'node' && selected.id === block.id,
        data: {
          block,
          locked,
          onAddPort: (direction) => {
            if (locked) return;
            const current = latest.current.process;
            latest.current.onChange({ ...current, nodes: current.nodes.map(node => node.id === block.id ? addNodePort(node, direction) : node) });
          },
          onDelete: () => {
            if (locked) return;
            latest.current.onRequestDelete({ nodeIds: [block.id], edgeIds: [] });
          },
          summary: block.kind === 'lead' ? `${block.config.groups?.length ?? 0} групп · ${block.config.groups?.reduce((sum, group) => sum + group.actions.length, 0) ?? 0} действий · ${block.config.groupMode === 'all' ? 'все подходящие' : 'первая подходящая'}` : block.kind === 'wait' ? block.config.waitMode === 'condition' ? 'До выполнения условия' : block.config.waitMode === 'date' ? `До ${block.config.scheduledAt ? new Date(block.config.scheduledAt).toLocaleString('ru-RU') : 'выбора даты'}` : `Через ${block.config.minutes ?? 0} мин.` : block.kind === 'end' && block.config.finishMode === 'funnel' ? 'Передача в другую воронку' : block.kind === 'end' && block.config.finishMode === 'process' ? 'Передача в другой процесс' : block.kind === 'parallel-join'
            ? `Слияние: ${block.config.joinMode === 'or' ? 'ИЛИ · первая ветка' : 'И · все ветки'}`
            : block.kind === 'wait-field'
              ? fieldWaitDescription(block.config, fields.find(field => field.value === block.config.field))
              : block.kind === 'stage-changed'
                ? `${block.config.fromStageId ? `Из «${stages.find(stage => stage.id === block.config.fromStageId)?.title ?? 'Удалённый этап'}» → ` : 'При переходе → '}${block.config.stageId ? `«${stages.find(stage => stage.id === block.config.stageId)?.title ?? 'Удалённый этап'}»` : 'любой этап'}`
                : '',
          triggers: [...(block.config.activation ? [block.config.activation] : []), ...(block.config.triggers ?? [])].map((trigger) => {
            const stored = fields.find((option) => option.value === trigger.field);
            const field = trigger.field ? readableFieldLabel(stored ?? { value: trigger.field }) : '';
            if ('fieldMode' in trigger && trigger.event === 'field-changed') return `${field || 'Выберите поле'} · ${trigger.fieldMode === 'filled' ? 'Заполнено' : 'Следующее изменение'}`;
            if (trigger.event === 'field-filled') return field ? `«${field}» заполнено` : 'Выберите поле';
            const event = eventOptions.find((option) => option.value === trigger.event)?.label ?? 'Выберите тип триггера';
            return field ? `${event} · ${field}` : event;
          }),
          actions: (block.kind === 'lead' ? (block.config.groups ?? []).flatMap(group => group.actions) : block.config.actions ?? []).map(
            (action) =>
              action.action === 'stage-transition'
                ? action.stageId
                  ? `Перевести на этап «${stages.find((stage) => stage.id === action.stageId)?.title ?? 'Удалённый этап'}»`
                  : 'Выберите целевой этап'
                : actionOptions.find((option) => option.value === action.action)?.label ?? 'Выберите целевой этап',
          ),
          issue: issues.some((issue) => issue.nodeId === block.id),
          state:
            run && block.kind === 'parallel-join' && joinProgress(run, block.id)
              ? joinProgress(run, block.id)
              : run?.pending.some((item) => item.nodeId === block.id)
              ? run.pending.find(item => item.nodeId === block.id)!.message
              : run?.activeNodeId === block.id
                ? 'Текущий блок'
                : run?.completedNodes.includes(block.id)
                  ? 'Выполнено'
                  : '',
        },
      })),
    [process.nodes, selected, issues, run, stages, fields, locked],
  );
  const [nodes, setNodes] = useState(projected);
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = projected;
    setNodes(projected);
  }, [projected]);
  useEffect(() => {
    if (instance) void instance.setViewport(process.viewport);
  }, [instance, process.viewport]);
  useEffect(() => {
    if (!instance) return;
    // Consume only after rAF survives cleanup and fresh geometry is known.
    // Advancing before rAF loses deferred requests when cleanup cancels or measure blocks.
    const incoming = focus;
    const token = ++focusFitToken.current;
    const handle = requestAnimationFrame(() => {
      if (token !== focusFitToken.current) return;
      const fresh = measureFrame();
      setFitFrame(fresh);
      const decision = advanceFocusFitPlan(focusPlan.current, incoming, fresh.ready);
      focusPlan.current = decision.next;
      if (!decision.fitId) return;
      if (!latest.current.process.nodes.some((item) => item.id === decision.fitId)) return;
      applySafeFit(instance, fresh, {
        nodes: [{ id: decision.fitId }],
        maxZoom: 1,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160,
      });
    });
    return () => cancelAnimationFrame(handle);
  }, [fitFrame.ready, focus, instance]);
  const edges: Edge[] = process.edges.map((edge) => ({
    ...edge,
    sourceHandle: edge.branch,
    targetHandle: edge.targetPort ?? 'input',
    type: 'default',
    selected: selected?.kind === 'edge' && selected.id === edge.id,
    label:
      edge.title ||
      (process.nodes.find((node) => node.id === edge.source) ? ports(process.nodes.find((node) => node.id === edge.source)!) : []).find((port) => port.id === edge.branch)
        ?.title,

    className: run?.traversedEdges.includes(edge.id)
      ? 'bp-edge-traversed'
      : issues.some((issue) => issue.edgeId === edge.id)
        ? 'bp-edge-invalid'
        : '',
  }));
  function connect(connection: Connection, edgeId?: string) {
    const current = latest.current.process;
    const branch = connection.sourceHandle ?? 'next';
    const error = connectionIssue(current, connection.source, connection.target, branch, edgeId, connection.targetHandle ?? 'input');
    if (error) {
      onError(error);
      return;
    }
    const existing = current.edges.find((edge) => edge.id === edgeId);
    const edge = {
      id: edgeId ?? crypto.randomUUID(),
      source: connection.source,
      target: connection.target,
      branch,
      targetPort: connection.targetHandle ?? 'input',
      title: existing?.title ?? '',
    };
    latest.current.onChange({
      ...current,
      edges: [...current.edges.filter((item) => item.id !== edge.id), edge],
    });
    onSelect({ kind: 'edge', id: edge.id });
    onError('');
  }
  return (
    <div
      className="bp-canvas"
      ref={root}
      onDragOver={(event) => {
        if (!locked) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        if (locked || !instance) return;
        const kind = event.dataTransfer.getData('application/hrm-block') as BlockKind;
        if (!(kind in blockCatalog)) return;
        const position = instance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
        onAdd(kind, position);
      }}
    >
      <ReactFlow<FlowNode>
        proOptions={{ hideAttribution: true }}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={setInstance}
        defaultViewport={process.viewport}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        deleteKeyCode={locked ? null : ['Delete', 'Backspace']}
        onBeforeDelete={async ({ nodes: pendingNodes, edges: pendingEdges }) => {
          if (locked) return false;
          latest.current.onRequestDelete({
            nodeIds: pendingNodes.map((node) => node.id),
            edgeIds: pendingEdges.map((edge) => edge.id),
          });
          return false;
        }}
        panOnDrag={[0, 1]}
        multiSelectionKeyCode={null}
        nodesDraggable={!locked}
        nodesConnectable={!locked}
        edgesReconnectable={!locked}
        onNodesChange={(changes) => {
          const next = applyNodeChanges(changes, nodesRef.current);
          nodesRef.current = next;
          setNodes(next);
          const selection = changes.find((change) => change.type === 'select' && change.selected);
          if (selection?.type === 'select') onSelect({ kind: 'node', id: selection.id });
          if (!locked && changes.some((change) => change.type === 'position' && change.dragging === false)) {
            const current = latest.current.process;
            latest.current.onChange({
              ...current,
              nodes: current.nodes.map((block) => ({
                ...block,
                position: next.find((node) => node.id === block.id)?.position ?? block.position,
              })),
            });
          }
        }}
        onConnect={(connection) => connect(connection)}
        onReconnect={(edge, connection) => connect(connection, edge.id)}
        onEdgesChange={(changes) => {
          const selection = changes.find((change) => change.type === 'select' && change.selected);
          if (selection?.type === 'select') onSelect({ kind: 'edge', id: selection.id });
        }}
        onConnectStart={() => onConnecting(true)}
        onConnectEnd={(_, state) => {
          onConnecting(false);
          if (!state.isValid)
            onError('Соединение не завершено. Выберите вход другого блока и свободный выход.');
        }}
        onReconnectStart={() => onConnecting(true)}
        onReconnectEnd={() => onConnecting(false)}
        onNodeClick={(_, node) => {
          onSelect({ kind: 'node', id: node.id });
        }}
        onEdgeClick={(_, edge) => onSelect({ kind: 'edge', id: edge.id })}
        onPaneClick={() => onSelect(null)}
        onMove={(_, viewport) => setZoom(viewport.zoom)}
        onMoveEnd={(_, viewport) => {
          const current = latest.current.process;
          if (!locked && JSON.stringify(viewport) !== JSON.stringify(current.viewport))
            latest.current.onChange({ ...current, viewport });
        }}
        ariaLabelConfig={{
          'node.a11yDescription.default': 'Нажмите Enter для выбора. Перемещайте блок стрелками.',
          'edge.a11yDescription.default': 'Нажмите Enter для выбора перехода.',
          'minimap.ariaLabel': 'Миникарта процесса',
        }}
      >
        <FitOnRequest instance={instance} request={fitRequest} blocks={process.nodes} frame={fitFrame} />
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="var(--text-basic-hint)"
        />
        {process.nodes.length === 0 && (
          <Panel position="top-left">
            <div className="bp-stack">
              <Text>Добавьте первый блок процесса.</Text>
              <Button size={Size.Sm} onClick={() => onAdd('lead-created', { x: 300, y: 60 })}>
                Добавить начало
              </Button>
            </div>
          </Panel>
        )}
        {showMap && <MiniMap
          position="bottom-right"
          pannable
          zoomable
          className="bp-minimap"
          nodeColor="var(--background-brand-medium-default)"
          maskColor="var(--background-basic-overlay)"
        />}
        <Panel position="bottom-right">
          <div className="bp-canvas-tools">
            <IconButton
              size={Size.Sm}
              type={Type.Flat}
              color={Color.Secondary}
              icon={Map}
              aria-label={showMap ? 'Скрыть миникарту' : 'Показать миникарту'}
              title={showMap ? 'Скрыть миникарту' : 'Показать миникарту'}
              aria-pressed={showMap}
              onClick={() => setShowMap((value) => !value)}
            />
            <Separator rotate margin="0" width="var(--generic-spacing-8)" className="bp-tool-separator" aria-hidden="true" />
            <div className="bp-zoom-controls">
            <IconButton
              size={Size.Sm}
              color={Color.Secondary}
              type={Type.Flat}
              icon={Minus}
              aria-label="Уменьшить масштаб"
              title="Уменьшить масштаб"
              disabled={zoom <= MIN_ZOOM + 1e-6}
              onClick={() => instance?.zoomOut()}
            />
            <Text className="bp-zoom-value" variant="b3">{Math.round(zoom * 100)}%</Text>
            <IconButton
              size={Size.Sm}
              color={Color.Secondary}
              type={Type.Flat}
              icon={Plus}
              aria-label="Увеличить масштаб"
              title="Увеличить масштаб"
              disabled={zoom >= MAX_ZOOM - 1e-6}
              onClick={() => instance?.zoomIn()}
            />
            </div>
            <Separator rotate margin="0" width="var(--generic-spacing-8)" className="bp-tool-separator" aria-hidden="true" />
            <IconButton
              size={Size.Sm}
              color={Color.Secondary}
              type={Type.Flat}
              icon={Focus}
              aria-label="Вписать схему в видимую область"
              title="Вписать схему в видимую область"
              onClick={() => applySafeFit(instance, fitFrame)}
            />
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
