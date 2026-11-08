'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Alert, Button, Color, Input, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { graphErrors, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { ProcessEdge, ProcessGraph, StageDefinition } from '@/lib/hrm/model';
import { Choice } from './kit-field';

type Selection = { kind: 'node' | 'edge'; id: string } | null;
type Gesture = { pointerId: number; clientX: number; clientY: number; graph: ProcessGraph; nodeId?: string };

export function FunnelGraph({ draft, onChange, onEditStage, onPendingChange }: {
  draft: EditorDraft; onChange: (next: EditorDraft) => void; onEditStage: (stage: StageDefinition) => void; onPendingChange: (pending: boolean) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<ProcessGraph | null>(null);
  const previewRef = useRef<ProcessGraph | null>(null);
  const [unit, setUnit] = useState(60);
  const [selection, setSelection] = useState<Selection>(null);
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    const element = surface.current;
    if (element) setUnit(parseFloat(getComputedStyle(element).getPropertyValue('--generic-spacing-20')) || 60);
  }, []);
  const graph = preview ?? draft.graph;
  const selectedNode = graph.nodes.find(node => selection?.kind === 'node' && node.id === selection.id);
  const selectedStage = draft.stages.find(stage => stage.id === selectedNode?.stageId);
  const selectedEdge = graph.edges.find(edge => selection?.kind === 'edge' && edge.id === selection.id);
  const width = unit * 4;
  const height = unit * 2;
  function update(next: ProcessGraph) {
    const errors = graphErrors(next);
    if (errors.length) { setError(errors.join(' ')); return; }
    setError(''); onChange({ ...draft, graph: next });
  }
  function pending(id: string | null) { setSource(id); onPendingChange(id !== null); setError(''); }
  function connect(target: string) {
    if (!source) return;
    const next = { ...draft.graph, edges: [...draft.graph.edges, { id: crypto.randomUUID(), source, target, title: '' }] };
    const errors = graphErrors(next);
    if (errors.length) { setError(errors.join(' ')); return; }
    update(next); pending(null);
    setSelection({ kind: 'edge', id: next.edges.at(-1)!.id });
  }
  function begin(event: PointerEvent, nodeId?: string) {
    if (event.button !== 0 || source) return;
    event.preventDefault(); event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, graph: structuredClone(draft.graph), nodeId };
    if (nodeId) setSelection({ kind: 'node', id: nodeId });
    else setSelection(null);
  }
  function move(event: PointerEvent) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.clientX;
    const dy = event.clientY - current.clientY;
    const base = current.graph;
    const next = current.nodeId ? { ...base, nodes: base.nodes.map(node => node.id === current.nodeId ? { ...node, x: node.x + dx / base.viewport.zoom / unit, y: node.y + dy / base.viewport.zoom / unit } : node) } : {
      ...base, viewport: { ...base.viewport, x: base.viewport.x + dx, y: base.viewport.y + dy },
    };
    previewRef.current = next; setPreview(next);
  }
  function finish(event: PointerEvent) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    if (previewRef.current && event.type !== 'pointercancel') update(previewRef.current);
    gesture.current = null; previewRef.current = null; setPreview(null);
  }
  function zoom(factor: number, anchor?: { x: number; y: number }) {
    const viewport = draft.graph.viewport;
    const nextZoom = Math.min(3, Math.max(0.25, viewport.zoom * factor));
    const rect = surface.current?.getBoundingClientRect();
    const center = anchor ?? { x: (rect?.width ?? 0) / 2, y: (rect?.height ?? 0) / 2 };
    update({ ...draft.graph, viewport: { zoom: nextZoom, x: center.x - (center.x - viewport.x) * nextZoom / viewport.zoom, y: center.y - (center.y - viewport.y) * nextZoom / viewport.zoom } });
  }
  function fit() {
    const rect = surface.current?.getBoundingClientRect();
    if (!rect || !graph.nodes.length) return;
    const left = Math.min(...graph.nodes.map(node => node.x * unit));
    const top = Math.min(...graph.nodes.map(node => node.y * unit));
    const right = Math.max(...graph.nodes.map(node => node.x * unit + width));
    const bottom = Math.max(...graph.nodes.map(node => node.y * unit + height));
    const zoom = Math.min(1, (rect.width - unit * 2) / (right - left), (rect.height - unit * 2) / (bottom - top));
    update({ ...graph, viewport: { zoom: Math.max(0.25, zoom), x: unit - left * zoom, y: unit - top * zoom } });
  }
  return <div className="fe-graph-layout" role="tabpanel" aria-label="Бизнес-процесс">
    <div className="fe-graph-main">
      <div className="fe-toolbar">
        <Button size={Size.Sm} type={Type.Ghost} aria-label="Уменьшить масштаб" onClick={() => zoom(1 / 1.2)}>−</Button>
        <Text>{Math.round(graph.viewport.zoom * 100)}%</Text>
        <Button size={Size.Sm} type={Type.Ghost} aria-label="Увеличить масштаб" onClick={() => zoom(1.2)}>+</Button>
        <Button size={Size.Sm} type={Type.Ghost} onClick={fit}>Показать весь граф</Button>
        {source ? <Button size={Size.Sm} type={Type.Outline} onClick={() => pending(null)}>Отменить связь</Button> : <Text>Перетаскивайте фон для перемещения холста</Text>}
      </div>
      {source && <Alert className="lab-inline-alert" title="Выберите вход другого узла, чтобы завершить связь" />}
      {error && <Alert className="lab-inline-alert" role="alert" type={Color.Danger} title={error} />}
      <div className="fe-canvas" ref={surface} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onWheel={event => {
        const rect = surface.current!.getBoundingClientRect();
        zoom(event.deltaY < 0 ? 1.1 : 1 / 1.1, { x: event.clientX - rect.left, y: event.clientY - rect.top });
      }}>
        <svg className="fe-svg" aria-label="Холст бизнес-процесса" onPointerDown={event => { if (event.target === event.currentTarget) begin(event); }}>
          <defs><marker id="fe-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" /></marker></defs>
          <g transform={`translate(${graph.viewport.x} ${graph.viewport.y}) scale(${graph.viewport.zoom})`}>
            {graph.edges.map(edge => {
              const from = graph.nodes.find(node => node.id === edge.source);
              const to = graph.nodes.find(node => node.id === edge.target);
              if (!from || !to) return null;
              const x1 = from.x * unit + width, y1 = from.y * unit + height / 2;
              const x2 = to.x * unit, y2 = to.y * unit + height / 2;
              const bend = Math.max(unit, Math.abs(x2 - x1) / 2);
              const path = `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`;
              return <g key={edge.id} className="fe-edge" data-selected={selectedEdge?.id === edge.id} role="button" tabIndex={0} aria-label={`Связь ${draft.stages.find(stage => stage.id === from.stageId)?.title} → ${draft.stages.find(stage => stage.id === to.stageId)?.title}`} onClick={() => setSelection({ kind: 'edge', id: edge.id })} onKeyDown={event => { if (event.key === 'Enter') setSelection({ kind: 'edge', id: edge.id }); }}>
                <path className="fe-edge-hit" d={path} /><path className="fe-edge-line" d={path} markerEnd="url(#fe-arrow)" />
                {edge.title && <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - unit / 4}>{edge.title}</text>}
              </g>;
            })}
            {graph.nodes.map(node => {
              const stage = draft.stages.find(item => item.id === node.stageId);
              if (!stage) return null;
              return <foreignObject key={node.id} x={node.x * unit} y={node.y * unit} width={width} height={height}>
                <div className="fe-node" data-color={stage.color ?? 'generic'} data-selected={selectedNode?.id === node.id}>
                  <div className="fe-node-title" role="button" tabIndex={0} aria-label={`Узел ${stage.title}`} onPointerDown={event => begin(event, node.id)} onKeyDown={event => { if (event.key === 'Enter') setSelection({ kind: 'node', id: node.id }); }}>
                    <Text weight="bold">{stage.title}</Text>
                    <Text>{stage.id === draft.stages[0]?.id ? 'Старт' : stage.id === draft.stages.at(-1)?.id ? 'Финал' : 'Этап'}</Text>
                  </div>
                  <div className="fe-row">
                    <Button size={Size.Xs} type={Type.Outline} disabled={!source} onClick={() => connect(node.id)} aria-label={`Вход ${stage.title}`}>Вход</Button>
                    <Button size={Size.Xs} type={Type.Outline} onClick={() => pending(node.id)} aria-label={`Создать связь из ${stage.title}`}>Выход +</Button>
                  </div>
                </div>
              </foreignObject>;
            })}
          </g>
        </svg>
      </div>
    </div>
    <aside className="fe-panel" aria-label="Настройки выбранного элемента">
      <Text as="h2" variant="h4">Настройки</Text>
      {selectedStage && <><Text weight="bold">{selectedStage.title}</Text><Button size={Size.Sm} type={Type.Outline} onClick={() => onEditStage(selectedStage)}>Название и цвет</Button><Button size={Size.Sm} onClick={() => pending(selectedNode!.id)}>Создать связь</Button></>}
      {selectedEdge && <EdgeSettings key={selectedEdge.id + JSON.stringify(selectedEdge)} edge={selectedEdge} draft={draft} onSave={edge => update({ ...graph, edges: graph.edges.map(item => item.id === edge.id ? edge : item) })} onDelete={() => setDeleting(true)} />}
      {!selectedStage && !selectedEdge && <Text>Выберите узел или связь на холсте. Для создания связи нажмите «Выход +», затем «Вход» другого узла.</Text>}
    </aside>
    {deleting && selectedEdge && <Modal open size={Size.Md} title="Удалить связь?" onOpenChange={open => { if (!open) setDeleting(false); }} bottomSlot={<div className="fe-row"><Button type={Type.Ghost} onClick={() => setDeleting(false)}>Отмена</Button><Button color={Color.Danger} onClick={() => { update({ ...graph, edges: graph.edges.filter(edge => edge.id !== selectedEdge.id) }); setDeleting(false); setSelection(null); }}>Удалить</Button></div>}><Text>Связь будет удалена из бизнес-процесса.</Text></Modal>}
  </div>;
}
function EdgeSettings({ edge, draft, onSave, onDelete }: { edge: ProcessEdge; draft: EditorDraft; onSave: (edge: ProcessEdge) => void; onDelete: () => void }) {
  const [title, setTitle] = useState(edge.title);
  const [source, setSource] = useState(edge.source);
  const [target, setTarget] = useState(edge.target);
  const options = draft.graph.nodes.map(node => ({ value: node.id, label: draft.stages.find(stage => stage.id === node.stageId)?.title ?? node.id }));
  return <form className="fe-stack" onSubmit={event => { event.preventDefault(); onSave({ ...edge, title: title.trim(), source, target }); }}>
    <Text weight="bold">Связь</Text>
    <Input label="Название связи" value={title} maxLength={100} onChange={event => setTitle(event.target.value)} />
    <Choice label="Из этапа" value={source} options={options} onChange={setSource} />
    <Choice label="В этап" value={target} options={options} onChange={setTarget} />
    <Button htmlType="submit" size={Size.Sm}>Применить</Button>
    <Button color={Color.Danger} type={Type.Outline} size={Size.Sm} onClick={onDelete}>Удалить связь</Button>
  </form>;
}
