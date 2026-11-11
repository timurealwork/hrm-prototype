'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  MarkerType,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  applyNodeChanges,
  useNodesInitialized,
  useUpdateNodeInternals,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import { Button, Card, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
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
  ListFilter,
  Plus,
  Minus,
  Focus,
} from 'lucide-react';
import {
  blockCatalog,
  eventOptions,
  actionOptions,
  triggerModes,
  ports,
  inputPorts,
  type Automation,
  type AutomationNode,
  type BlockKind,
  type Issue,
  type ProcessField,
} from '@/lib/automation/model';
import { connectionIssue } from '@/lib/automation/validate';
import { joinProgress, type Simulation } from '@/lib/automation/runtime';
import { fieldWaitDescription } from '@/lib/automation/field-wait';
import type { StageDefinition } from '@/lib/hrm/model';
import '@xyflow/react/dist/style.css';

export const blockIcons = {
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
  { block: AutomationNode; triggers: string[]; actions: string[]; summary: string; issue: boolean; state: string },
  'block'
>;
function BlockView({ id, data, selected }: NodeProps<FlowNode>) {
  const outputs = ports(data.block);
  const inputs = inputPorts(data.block);
  const signature = [...inputs, ...outputs].map((port) => port.id).join(',');
  const update = useUpdateNodeInternals();
  useEffect(() => {
    update(id);
  }, [id, signature, update]);
  const Icon = blockIcons[data.block.kind];
  return (
    <Card
      size={Size.Xs}
      className="bp-node"
      data-tone={blockCatalog[data.block.kind].tone}
      data-selected={selected}
      data-issue={data.issue}
      data-state={data.state}
    >
      {inputs.map((port, index) => <Handle key={port.id} type="target" position={Position.Top} id={port.id} style={{ left: `${((index + 0.5) / inputs.length) * 100}%` }} aria-label={`Вход ${port.title}`} />)}
      {inputs.length > 1 && <div className="bp-node-outputs">{inputs.map(port => <Text key={port.id}>{port.title}</Text>)}</div>}
      <div className="bp-node-heading">
        <Icon aria-hidden="true" />
        <Text weight="bold">{data.block.title || blockCatalog[data.block.kind].title}</Text>
      </div>
      {(data.block.kind !== 'automation' || data.block.title !== blockCatalog.automation.title) && (
        <Text className="bp-node-kind">{blockCatalog[data.block.kind].title}</Text>
      )}
      {data.summary && <Text className="bp-node-kind bp-node-summary">{data.summary}</Text>}
      {data.block.kind === 'automation' && (
        <>
          <Text weight="bold" className="bp-node-kind">
            Когда{data.triggers.length > 1 && ` · ${triggerModes.find(
              (mode) => mode.value === (data.block.config.triggerMode ?? 'or'),
            )?.label}`}
          </Text>
          {data.triggers.slice(0, 3).map((text, index) => (
            <Text key={index} className="bp-node-kind bp-node-summary">
              {text}
            </Text>
          ))}
          {data.triggers.length > 3 && <Text className="bp-node-kind">Ещё триггеров · {data.triggers.length - 3}</Text>}
          {!data.triggers.length && <Text className="bp-node-kind">Добавьте триггер</Text>}
          <Text weight="bold" className="bp-node-kind">
            Тогда
          </Text>
          {data.actions.slice(0, 2).map((text, index) => (
            <Text key={index} className="bp-node-kind bp-node-summary">
              {index + 1}. {text}
            </Text>
          ))}
          {data.actions.length > 2 && <Text className="bp-node-kind">Ещё действий · {data.actions.length - 2}</Text>}
          {!data.actions.length && <Text className="bp-node-kind">Добавьте действие</Text>}
        </>
      )}
      {data.issue && <Text className="bp-node-error">Требует настройки</Text>}
      {data.state && <Text className="bp-node-kind">{data.state}</Text>}
      {outputs.length > 0 && (
        <div className="bp-node-outputs">
          {outputs.map((port) => (
            <Text key={port.id}>{port.title}</Text>
          ))}
        </div>
      )}
      {outputs.map((port, index) => (
        <Handle
          key={port.id}
          type="source"
          position={Position.Bottom}
          id={port.id}
          style={{ left: `${((index + 0.5) / outputs.length) * 100}%` }}
          aria-label={`Выход ${port.title}`}
        />
      ))}
    </Card>
  );
}
const nodeTypes = { block: BlockView };

function FitOnRequest({
  instance,
  request,
  blocks,
}: {
  instance: ReactFlowInstance<FlowNode> | null;
  request: number;
  blocks: AutomationNode[];
}) {
  const initialized = useNodesInitialized();
  const fitted = useRef(0);
  useEffect(() => {
    if (!instance || !initialized || request === fitted.current) return;
    const frame = requestAnimationFrame(() => {
      if (!blocks.every(({ id }) => instance.getNode(id)?.measured?.height)) return;
      fitted.current = request;
      void instance.fitView({ padding: 0.2 });
    });
    return () => cancelAnimationFrame(frame);
  }, [blocks, initialized, instance, request]);
  return null;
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
  stages: StageDefinition[];
  fields: ProcessField[];
}) {
  const [instance, setInstance] = useState<ReactFlowInstance<FlowNode> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState(60);
  const latest = useRef({ process, onChange });
  latest.current = { process, onChange };
  const projected = useMemo<FlowNode[]>(
    () =>
      process.nodes.map((block) => ({
        id: block.id,
        type: 'block',
        position: block.position,
        selected: selected?.kind === 'node' && selected.id === block.id,
        data: {
          block,
          summary: block.kind === 'parallel-join'
            ? `Слияние: ${block.config.joinMode === 'or' ? 'ИЛИ · первая ветка' : 'И · все ветки'}`
            : block.kind === 'wait-field'
              ? fieldWaitDescription(block.config, fields.find(field => field.value === block.config.field))
              : block.kind === 'stage-changed'
                ? `${block.config.fromStageId ? `Из «${stages.find(stage => stage.id === block.config.fromStageId)?.title ?? 'Удалённый этап'}» → ` : 'При переходе → '}${block.config.stageId ? `«${stages.find(stage => stage.id === block.config.stageId)?.title ?? 'Удалённый этап'}»` : 'любой этап'}`
                : '',
          triggers: (block.config.triggers ?? []).map((trigger) => {
            const field = fields.find((option) => option.value === trigger.field)?.label ?? trigger.field;
            if (trigger.event === 'field-filled') return field ? `«${field}» заполнено` : 'Выберите поле';
            const event = eventOptions.find((option) => option.value === trigger.event)?.label ?? 'Выберите поле';
            return field ? `${event} · ${field}` : event;
          }),
          actions: (block.config.actions ?? []).map(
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
    [process.nodes, selected, issues, run, stages, fields],
  );
  const [nodes, setNodes] = useState(projected);
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = projected;
    setNodes(projected);
  }, [projected]);
  useEffect(() => {
    const value = parseFloat(getComputedStyle(root.current!).getPropertyValue('--generic-spacing-20'));
    if (value > 0) setUnit(value);
  }, []);
  useEffect(() => {
    if (instance) void instance.setViewport(process.viewport);
  }, [instance, process.viewport]);
  useEffect(() => {
    if (!instance || !focus) return;
    const node = latest.current.process.nodes.find((item) => item.id === focus.id);
    if (node) void instance.setCenter(node.position.x + unit * 2, node.position.y + unit, { zoom: 1 });
  }, [focus, instance, unit]);
  const edges: Edge[] = process.edges.map((edge) => ({
    ...edge,
    sourceHandle: edge.branch,
    targetHandle: edge.targetPort ?? 'input',
    type: 'smoothstep',
    selected: selected?.kind === 'edge' && selected.id === edge.id,
    label:
      edge.title ||
      (process.nodes.find((node) => node.id === edge.source) ? ports(process.nodes.find((node) => node.id === edge.source)!) : []).find((port) => port.id === edge.branch)
        ?.title,
    markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--text-basic-complementary)' },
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
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onInit={setInstance}
        defaultViewport={process.viewport}
        minZoom={0.1}
        maxZoom={2.5}
        deleteKeyCode={null}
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
        onNodeClick={(_, node) => onSelect({ kind: 'node', id: node.id })}
        onEdgeClick={(_, edge) => onSelect({ kind: 'edge', id: edge.id })}
        onPaneClick={() => onSelect(null)}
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
        <FitOnRequest instance={instance} request={fitRequest} blocks={process.nodes} />
        <Background
          variant={BackgroundVariant.Dots}
          gap={unit / 3}
          size={unit / 60}
          color="var(--line-basic-generic)"
        />
        {process.nodes.length === 0 && (
          <Panel position="top-left">
            <div className="bp-stack">
              <Text>Добавьте первый блок процесса.</Text>
              <Button size={Size.Sm} onClick={() => onAdd('start', { x: 300, y: 60 })}>
                Добавить начало
              </Button>
            </div>
          </Panel>
        )}
        <MiniMap
          position="bottom-left"
          pannable
          zoomable
          className="bp-minimap"
          nodeColor="var(--background-brand-medium-default)"
          maskColor="var(--background-basic-overlay)"
        />
        <Panel position="bottom-right">
          <div className="bp-canvas-tools">
            <Button
              size={Size.Sm}
              type={Type.Ghost}
              iconOnly={Plus}
              aria-label="Увеличить"
              onClick={() => instance?.zoomIn()}
            />
            <Button
              size={Size.Sm}
              type={Type.Ghost}
              iconOnly={Minus}
              aria-label="Уменьшить"
              onClick={() => instance?.zoomOut()}
            />
            <Button
              size={Size.Sm}
              type={Type.Ghost}
              iconOnly={Focus}
              aria-label="Показать всю схему"
              onClick={() => instance?.fitView({ padding: 0.2 })}
            />
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
