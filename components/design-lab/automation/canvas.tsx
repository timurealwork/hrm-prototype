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
  useUpdateNodeInternals,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react';
import { Button, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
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
  fields,
  ports,
  type Automation,
  type AutomationNode,
  type BlockKind,
  type Issue,
} from '@/lib/automation/model';
import { connectionIssue } from '@/lib/automation/validate';
import type { Simulation } from '@/lib/automation/runtime';
import type { StageDefinition } from '@/lib/hrm/model';
import '@xyflow/react/dist/style.css';

export const blockIcons = {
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
  { block: AutomationNode; triggers: string[]; actions: string[]; issue: boolean; state: string },
  'block'
>;
function BlockView({ id, data, selected }: NodeProps<FlowNode>) {
  const outputs = ports(data.block);
  const signature = outputs.map((port) => port.id).join(',');
  const update = useUpdateNodeInternals();
  useEffect(() => {
    update(id);
  }, [id, signature, update]);
  const Icon = blockIcons[data.block.kind];
  return (
    <div
      className="bp-node"
      data-tone={blockCatalog[data.block.kind].tone}
      data-selected={selected}
      data-issue={data.issue}
      data-state={data.state}
    >
      {data.block.kind !== 'start' && (
        <Handle type="target" position={Position.Top} id="input" aria-label="Вход блока" />
      )}
      <div className="bp-node-heading">
        <Icon aria-hidden="true" />
        <Text weight="bold">{data.block.title || blockCatalog[data.block.kind].title}</Text>
      </div>
      <Text className="bp-node-kind">{blockCatalog[data.block.kind].title}</Text>
      {data.block.kind === 'automation' && (
        <>
          <Text weight="bold" className="bp-node-kind">
            Когда · любое событие
          </Text>
          {data.triggers.map((text, index) => (
            <Text key={index} className="bp-node-kind">
              {text}
            </Text>
          ))}
          <Text weight="bold" className="bp-node-kind">
            Тогда · по порядку
          </Text>
          {data.actions.map((text, index) => (
            <Text key={index} className="bp-node-kind">
              {index + 1}. {text}
            </Text>
          ))}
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
    </div>
  );
}
const nodeTypes = { block: BlockView };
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
          triggers: (block.config.triggers ?? []).map(
            (trigger) =>
              `${eventOptions.find((option) => option.value === trigger.event)?.label ?? 'Выберите событие'}${trigger.field ? ` · ${fields.find((field) => field.value === trigger.field)?.label}` : ''}`,
          ),
          actions: (block.config.actions ?? []).map(
            (action) =>
              `${actionOptions.find((option) => option.value === action.action)?.label ?? 'Выберите действие'}${action.stageId ? ` · ${stages.find((stage) => stage.id === action.stageId)?.title ?? 'Этап удалён'}` : ''}`,
          ),
          issue: issues.some((issue) => issue.nodeId === block.id),
          state:
            run?.activeNodeId === block.id
              ? 'Текущий блок'
              : run?.pending.some((item) => item.nodeId === block.id)
                ? 'Ожидание'
                : run?.completedNodes.includes(block.id)
                  ? 'Выполнено'
                  : '',
        },
      })),
    [process.nodes, selected, issues, run, stages],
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
    if (!instance || !fitRequest) return;
    const frame = requestAnimationFrame(() => {
      void instance.fitView({ padding: 0.2 });
    });
    return () => cancelAnimationFrame(frame);
  }, [instance, fitRequest]);
  useEffect(() => {
    if (!instance || !focus) return;
    const node = latest.current.process.nodes.find((item) => item.id === focus.id);
    if (node) void instance.setCenter(node.position.x + unit * 2, node.position.y + unit, { zoom: 1 });
  }, [focus, instance, unit]);
  const edges: Edge[] = process.edges.map((edge) => ({
    ...edge,
    sourceHandle: edge.branch,
    targetHandle: 'input',
    type: 'smoothstep',
    selected: selected?.kind === 'edge' && selected.id === edge.id,
    label:
      edge.title ||
      ports(process.nodes.find((node) => node.id === edge.source)!).find((port) => port.id === edge.branch)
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
    const error = connectionIssue(current, connection.source, connection.target, branch, edgeId);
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
