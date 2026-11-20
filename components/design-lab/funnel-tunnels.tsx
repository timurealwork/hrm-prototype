'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { alertController, Button, Color, IconButton, Modal, Select, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ArrowDown, ArrowRightLeft, Trash2, X } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { availableTransferStages, transferBlocker } from '@/lib/hrm/transfer';
import { transferViaTunnel } from '@/lib/hrm/tunnels';
import { projectLead } from '@/lib/hrm/selectors';
import { HRM_PROGRAMS } from '@/lib/hrm/programs';
import type { EditorDraft } from '@/lib/hrm/funnel-editor';
import type { FunnelConfig, FunnelTunnel } from '@/lib/hrm/model';
import { Choice } from './kit-field';
import { stageAccent } from './kanban-column';
import './funnel-tunnels.css';

export function FunnelTunnels({ funnel, draft, onChange }: { funnel: FunnelConfig; draft: EditorDraft; onChange: (draft: EditorDraft) => void }) {
  const { state, transact } = useHrm();
  const catalog = funnelCatalog(state);
  const targets = catalog.filter(item => item.id !== funnel.id && !item.archived && !item.draft && item.canReceive !== false && availableTransferStages(item).length);
  const tunnels = draft.graph.tunnels ?? [];
  const [shown, setShown] = useState<string[]>([]);
  const [source, setSource] = useState<{ funnelId: string; stageId: string } | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const drawing = useRef<{ funnelId: string; stageId: string; x: number; y: number; moved: boolean } | null>(null);
  const [transfer, setTransfer] = useState<FunnelTunnel | null>(null);
  const [leadId, setLeadId] = useState('');
  const [paths, setPaths] = useState<{ id: string; d: string; x: number; y: number }[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const portRefs = useRef(new Map<string, HTMLButtonElement>());
  const rowIds = [...new Set([...tunnels.flatMap(item => [item.sourceFunnelId ?? funnel.id, item.targetFunnelId]), ...shown])].filter(id => id !== funnel.id);
  const rows = [{ ...funnel, stages: draft.stages }, ...rowIds.map(id => catalog.find(item => item.id === id)).filter((item): item is FunnelConfig => !!item)];
  useLayoutEffect(() => {
    const root = canvas.current;
    if (!root) return;
    function measure() {
      const bounds = root!.getBoundingClientRect();
      setPaths(tunnels.flatMap(tunnel => {
        const from = portRefs.current.get((tunnel.sourceFunnelId ?? funnel.id) + ':' + tunnel.sourceStageId + ':out')?.getBoundingClientRect();
        const to = portRefs.current.get(tunnel.targetFunnelId + ':' + tunnel.targetStageId + ':in')?.getBoundingClientRect();
        if (!from || !to) return [];
        const x1 = from.left + from.width / 2 - bounds.left, y1 = from.bottom - bounds.top;
        const x2 = to.left + to.width / 2 - bounds.left, y2 = to.top - bounds.top;
        const mid = (y1 + y2) / 2;
        return [{ id: tunnel.id, d: `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`, x: (x1 + x2) / 2, y: mid }];
      }));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.querySelectorAll('.ft-row').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [draft, funnel.id, rowIds.join('|')]);
  function update(next: FunnelTunnel[]) { onChange({ ...draft, graph: { ...draft.graph, tunnels: next } }); }
  function connect(targetFunnelId: string, targetStageId: string, origin = source) {
    if (!origin || origin.funnelId === targetFunnelId) { cancelDrawing(); return; }
    const target = rows.find(item => item.id === targetFunnelId);
    if (!target || !availableTransferStages(target).some(stage => stage.id === targetStageId) || target.draft || target.archived || target.canReceive === false) { cancelDrawing(); return; }
    const matches = (item: FunnelTunnel) => (item.sourceFunnelId ?? funnel.id) === origin.funnelId && item.sourceStageId === origin.stageId;
    const existing = tunnels.find(matches);
    update([...tunnels.filter(item => !matches(item)), { id: existing?.id ?? crypto.randomUUID(), sourceFunnelId: origin.funnelId, sourceStageId: origin.stageId, targetFunnelId, targetStageId }]);
    setSource(null); setPointer(null);
  }
  function cancelDrawing() { drawing.current = null; setSource(null); setPointer(null); }
  const sourcePort = source ? portRefs.current.get(source.funnelId + ':' + source.stageId + ':out')?.getBoundingClientRect() : null;
  const canvasBounds = canvas.current?.getBoundingClientRect();
  const preview = sourcePort && canvasBounds && pointer ? {
    x: sourcePort.left + sourcePort.width / 2 - canvasBounds.left,
    y: sourcePort.bottom - canvasBounds.top,
    endX: pointer.x - canvasBounds.left, endY: pointer.y - canvasBounds.top,
  } : null;
  const candidates = transfer ? Object.values(state.leads).filter(lead => lead.active && lead.funnelId === (transfer.sourceFunnelId ?? funnel.id) && lead.stageId === transfer.sourceStageId) : [];
  return <div className="ft-workspace">
    <div className="ft-toolbar">
      <Text variant="b3">{source ? 'Протяните линию до этапа другой воронки или выберите его нажатием' : 'Соедините этапы любых двух воронок за круглые порты'}</Text>
      {source && <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} iconLeft={X} onClick={cancelDrawing}>Отменить связь</Button>}
    </div>
    <div className="ft-scroll"><div className="ft-canvas" ref={canvas} onPointerMove={event => { if (source) setPointer({ x: event.clientX, y: event.clientY }); }} onKeyDown={event => { if (event.key === 'Escape') cancelDrawing(); }}>
      <svg className="ft-connections" aria-hidden="true"><defs><marker id="ft-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" /></marker></defs>
        {preview && <path className="ft-connection ft-connection-preview" d={`M ${preview.x} ${preview.y} C ${preview.x} ${(preview.y + preview.endY) / 2}, ${preview.endX} ${(preview.y + preview.endY) / 2}, ${preview.endX} ${preview.endY}`} markerEnd="url(#ft-arrow)" />}
        {paths.map(path => <path key={path.id} d={path.d} className="ft-connection" markerEnd="url(#ft-arrow)" />)}
      </svg>
      {rows.map((row, rowIndex) => <div className="ft-row" key={row.id}>
        <div className="ft-row-heading"><Text weight="bold">{row.title}</Text><Text variant="c2">{HRM_PROGRAMS.find(item => item.id === row.programId)?.title}</Text>
          <Text variant="c2">{rowIndex === 0 ? 'Текущая воронка' : 'Связанная воронка'}</Text>
          {rowIndex > 0 && !tunnels.some(tunnel => tunnel.targetFunnelId === row.id || tunnel.sourceFunnelId === row.id) && <IconButton icon={X} size={Size.Xs} type={Type.Flat} color={Color.Secondary} aria-label={`Убрать воронку ${row.title}`} onClick={() => setShown(shown.filter(id => id !== row.id))} />}
        </div>
        <div className="ft-stages">{[...row.stages].sort((a, b) => a.order - b.order).map((stage, index) => {
          const selected = source?.funnelId === row.id && source.stageId === stage.id;
          const receiving = !!source && source.funnelId !== row.id;
          const enabled = receiving ? !row.draft && !row.archived && row.canReceive !== false && availableTransferStages(row).some(item => item.id === stage.id) : row.canTransferOut !== false;
          return <div className="ft-stage" data-tunnel-funnel={row.id} data-tunnel-stage={stage.id} key={stage.id} data-selected={selected || undefined} data-connectable={receiving && enabled || undefined}>
            <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} className="ft-stage-card" disabled={!enabled}
              aria-label={`Этап ${stage.title}: ${row.title}`}
              onClick={() => receiving ? connect(row.id, stage.id) : selected ? cancelDrawing() : setSource({ funnelId: row.id, stageId: stage.id })}>
              <span className="lab-kanban-stage-icon" style={{ background: stageAccent(stage.color, index) }} /><span>{stage.title}</span>
            </Button>
            <IconButton ref={el => { const key = row.id + ':' + stage.id + ':out'; if (el) portRefs.current.set(key, el); else portRefs.current.delete(key); }}
              className="ft-port ft-port-source" icon={ArrowDown} size={Size.Xs} type={Type.Flat} color={Color.Brand}
              data-tunnel-funnel={row.id} data-tunnel-stage={stage.id}
              disabled={row.canTransferOut === false} aria-label={`Выход из этапа ${stage.title}: ${row.title}`}
              onPointerDown={event => {
                if (event.button !== 0) return;
                event.preventDefault(); event.stopPropagation(); event.currentTarget.focus();
                drawing.current = { funnelId: row.id, stageId: stage.id, x: event.clientX, y: event.clientY, moved: false };
                setSource({ funnelId: row.id, stageId: stage.id });
                setPointer({ x: event.clientX, y: event.clientY });
                event.currentTarget.setPointerCapture(event.pointerId);
              }} onPointerMove={event => {
                const drag = drawing.current;
                if (!drag) return;
                if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) drag.moved = true;
                setPointer({ x: event.clientX, y: event.clientY });
                const scroll = canvas.current?.parentElement;
                if (scroll) {
                  const bounds = scroll.getBoundingClientRect();
                  if (event.clientX > bounds.right - 40) scroll.scrollLeft += 16;
                  if (event.clientX < bounds.left + 40) scroll.scrollLeft -= 16;
                  if (event.clientY > bounds.bottom - 40) scroll.scrollTop += 16;
                  if (event.clientY < bounds.top + 40) scroll.scrollTop -= 16;
                }
              }} onPointerUp={event => {
                const drag = drawing.current;
                drawing.current = null;
                if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                if (!drag?.moved) return;
                const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-tunnel-funnel]');
                const targetFunnelId = target?.dataset.tunnelFunnel, targetStageId = target?.dataset.tunnelStage;
                if (targetFunnelId && targetStageId) connect(targetFunnelId, targetStageId, drag);
                else cancelDrawing();
              }} onPointerCancel={cancelDrawing} onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault(); setSource({ funnelId: row.id, stageId: stage.id }); setPointer(null);
                }
              }} />
            <IconButton ref={el => { const key = row.id + ':' + stage.id + ':in'; if (el) portRefs.current.set(key, el); else portRefs.current.delete(key); }}
              className="ft-port ft-port-target" icon={ArrowDown} size={Size.Xs} type={Type.Flat} color={Color.Brand}
              data-tunnel-funnel={row.id} data-tunnel-stage={stage.id}
              disabled={!receiving || !enabled} aria-label={`Вход в этап ${stage.title}: ${row.title}`}
              onClick={() => connect(row.id, stage.id)} />
          </div>;
        })}</div>
      </div>)}
      {paths.map(path => <div className="ft-tunnel-actions" key={path.id} style={{ left: path.x, top: path.y }}>
        <Text variant="c2">Туннель</Text><IconButton icon={ArrowRightLeft} size={Size.Xs} type={Type.Flat} color={Color.Secondary} title="Передать лида по туннелю" aria-label="Передать лида по туннелю" onClick={() => {
          const saved = state.funnels.find(item => item.id === funnel.id)?.graph?.tunnels?.find(item => item.id === path.id);
          const current = tunnels.find(item => item.id === path.id);
          if (draft.stages.some(stage => JSON.stringify(stage) !== JSON.stringify(funnel.stages.find(item => item.id === stage.id)))) { alertController.show({ message: 'Сначала сохраните изменения этапов.', type: 'info', duration: 7000 }); return; }
          if (JSON.stringify(saved) !== JSON.stringify(current)) { alertController.show({ message: 'Сначала сохраните изменения туннеля.', type: 'info', duration: 7000 }); return; }
          setLeadId(''); setTransfer(current!);
        }} />
        <IconButton icon={Trash2} size={Size.Xs} type={Type.Flat} color={Color.Secondary} aria-label="Удалить туннель" title="Удалить туннель" onClick={() => update(tunnels.filter(item => item.id !== path.id))} />
      </div>)}
      <div className="ft-add-row"><Select size={Size.Sm} label="Добавить воронку" placeholder="Выберите воронку" value={null} clearable={false}
        options={targets.filter(item => !rowIds.includes(item.id)).map(item => ({ value: item.id, label: `${HRM_PROGRAMS.find(program => program.id === item.programId)?.title} / ${item.title}` }))}
        onValueChange={id => { if (id) setShown([...shown, id]); }} /></div>
    </div></div>
    {transfer && <Modal open size={Size.Sm} title="Передать лида по туннелю" onOpenChange={open => { if (!open) setTransfer(null); }} bottomSlot={<div className="lab-create-actions"><Button type={Type.Flat} color={Color.Secondary} onClick={() => setTransfer(null)}>Отмена</Button><Button disabled={!leadId} onClick={() => {
      try { transact(next => {
        const saved = next.funnels.find(item => item.id === funnel.id)?.graph?.tunnels?.find(item => item.id === transfer.id);
        if (JSON.stringify(saved) !== JSON.stringify(transfer)) throw new Error('Туннель изменён. Откройте его заново.');
        transferViaTunnel(next, funnel.id, transfer.id, Number(leadId));
      }); setTransfer(null); alertController.show({ message: 'Лид передан по туннелю.', type: 'success', duration: 7000 }); } catch (cause) { alertController.show({ message: (cause as Error).message, type: 'error', duration: 7000 }); }
    }}>Передать</Button></div>}>
      <div className="lab-stack"><Text>{catalog.find(item => item.id === (transfer.sourceFunnelId ?? funnel.id))?.title} → {catalog.find(item => item.id === transfer.targetFunnelId)?.title}</Text>
        <Text variant="b3">Исходное участие будет завершено переводом. Данные кандидата и история сохранятся.</Text>
        <Choice label="Лид на исходном этапе" value={leadId} options={candidates.filter(lead => !transferBlocker(state, lead.id, transfer.targetFunnelId, transfer.targetStageId)).map(lead => ({ value: String(lead.id), label: `${projectLead(state, lead).name || 'Лид'} · №${lead.id}` }))} onChange={setLeadId} />
        {!candidates.length && <Text>На исходном этапе нет активных лидов.</Text>}
        {!!candidates.length && candidates.every(lead => transferBlocker(state, lead.id, transfer.targetFunnelId, transfer.targetStageId)) && <Text>Передача доступных лидов сейчас заблокирована. Проверьте обязательные данные и выполняющиеся автоматизации в карточке лида.</Text>}
      </div>
    </Modal>}
  </div>;
}
