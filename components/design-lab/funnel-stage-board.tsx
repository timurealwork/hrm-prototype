'use client';

import { Fragment, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, ButtonDrop, Color, Counter, CounterVariant, IconButton, Input, InputVariant, Popover, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Popover as Palette } from 'radix-ui';
import { ArrowLeft, ArrowRight, Copy, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import type { StageDefinition } from '@/lib/hrm/model';
import { stageColors } from '@/lib/hrm/funnel-editor';
import { KanbanColumn, stageAccent } from './kanban-column';

function StageColorPicker({ stage, index, onChange }: { stage: StageDefinition; index: number; onChange: (color: string) => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <Palette.Root open={open} onOpenChange={setOpen}>
    <Palette.Trigger asChild><Button ref={trigger} type={Type.Flat} color={Color.Inverse} size={Size.Xs} scaling={false}
      className="fe-color-trigger" aria-label={`Цвет этапа ${stage.title}`} title="Выбрать цвет">
      <span className="lab-kanban-stage-icon" style={{ background: stageAccent(stage.color, index) }} />
    </Button></Palette.Trigger>
    <Palette.Portal container={trigger.current?.closest('.alabuga-lab')}>
      <Palette.Content align="start" sideOffset={6} aria-label="Цвет этапа">
        <Popover.Surface className="fe-color-palette">
          <div className="fe-color-options" role="group" aria-label="Предзаданные цвета">
            {stageColors.map(option => <Button key={option.value} type={Type.Flat} size={Size.Xs} color={Color.Inverse} scaling={false}
              className="fe-color-swatch" aria-label={option.label} title={option.label} aria-pressed={stageAccent(stage.color, index) === stageAccent(option.value, index)}
              onClick={() => { onChange(option.value); setOpen(false); }}>
              <span className="lab-kanban-stage-icon" style={{ background: stageAccent(option.value, index) }} />
            </Button>)}
          </div>
        </Popover.Surface>
      </Palette.Content>
    </Palette.Portal>
  </Palette.Root>;
}

function InlineStageName({ stage, stages, onPreview, onCommit, onCancel }: {
  stage: StageDefinition; stages: StageDefinition[]; onPreview: (title: string) => void; onCommit: (title: string) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(stage.title);
  const [submitted, setSubmitted] = useState(false);
  const finished = useRef(false);
  const error = !title.trim() ? 'Введите название этапа.' : stages.some(item => item.id !== stage.id && item.title.trim() === title.trim()) ? 'Такое название уже есть.' : '';
  function commit() {
    if (finished.current) return;
    setSubmitted(true);
    if (error) return;
    finished.current = true;
    onCommit(title.trim());
  }
  return <Input autoFocus aria-label="Название этапа" variant={InputVariant.Clear} size={Size.Xs} clearable={false}
    className="fe-stage-name-input" inputClassName="fe-stage-name-control" value={title} maxLength={100}
    error={submitted && !!error} hintError={submitted && error || undefined}
    onFocus={event => event.currentTarget.select()} onChange={event => { setTitle(event.target.value); onPreview(event.target.value); }} onBlur={commit}
    onKeyDown={event => {
      if (event.key === 'Enter') { event.preventDefault(); commit(); }
      if (event.key === 'Escape') { event.preventDefault(); finished.current = true; onCancel(); }
    }} />;
}

export function FunnelStageBoard({ stages, leadCounts, editingId, onPreviewRename, onFinishEditing, onRename, onAdd, onEdit, onColor, onMove, onDelete }: {
  stages: StageDefinition[]; onAdd: (index: number, source?: StageDefinition) => void;
  leadCounts: Record<string, number>; editingId: string | null; onPreviewRename: (id: string, title: string) => void; onFinishEditing: () => void; onRename: (id: string, title: string) => void;
  onEdit: (stage: StageDefinition) => void; onMove: (id: string, index: number) => void; onDelete: (id: string) => void;
  onColor: (id: string, color: string) => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [insertion, setInsertion] = useState<number | null>(null);
  const [panning, setPanning] = useState(false);
  const [dragVisual, setDragVisual] = useState<{ id: string; x: number; y: number; width: number; height: number; markerX: number; markerY: number; markerHeight: number } | null>(null);
  const pan = useRef<{ x: number; scroll: number } | null>(null);
  const columnDrag = useRef<{ id: string; x: number; y: number; left: number; top: number; width: number; height: number; pointerId: number; active: boolean; insertion: number | null } | null>(null);
  function finishDrag() { columnDrag.current = null; setDragged(null); setInsertion(null); setDragVisual(null); }
  const draggedStage = stages.find(stage => stage.id === dragVisual?.id);
  function inserter(index: number) {
    return <div className="fe-inserter" data-insertion={insertion === index || undefined}>
      <IconButton icon={Plus} size={Size.Xs} type={Type.Flat} color={Color.Inverse}
        className="fe-insert-button" aria-label={index === 0 ? 'Добавить этап в начало' : `Добавить этап после ${stages[index - 1].title}`}
        title="Добавить этап" onClick={() => onAdd(index)} />
    </div>;
  }
  return <div className="lab-kanban-area fe-board-area">
    <div className="lab-kanban fe-board" role="tabpanel" aria-label="Этапы воронки" tabIndex={0}
      data-panning={panning || undefined} data-reordering={!!dragged || undefined}
      onPointerDown={event => {
        if (event.button !== 0 || event.pointerType === 'touch' || (event.target as HTMLElement).closest('button, a, input, textarea, select, [role="button"], [draggable="true"]')) return;
        pan.current = { x: event.clientX, scroll: event.currentTarget.scrollLeft };
        event.currentTarget.setPointerCapture(event.pointerId);
      }} onPointerMove={event => {
        if (!pan.current) return;
        const delta = event.clientX - pan.current.x;
        if (Math.abs(delta) > 3) setPanning(true);
        event.currentTarget.scrollLeft = pan.current.scroll - delta;
      }} onPointerUp={event => {
        pan.current = null; setPanning(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }} onPointerCancel={() => { pan.current = null; setPanning(false); }}
      onLostPointerCapture={() => { pan.current = null; setPanning(false); }}>
      {stages.map((stage, index) => <Fragment key={stage.id}>
        <KanbanColumn accent={stageAccent(stage.color, index)} className="fe-board-column" aria-label={`Этап ${index + 1}: ${stage.title}`}
          indicator={<StageColorPicker stage={stage} index={index} onChange={color => onColor(stage.id, color)} />}
          data-dragging={dragged === stage.id || undefined}
          data-insert-before={(index === 0 && insertion === 0) || undefined}
          leading={<IconButton icon={GripVertical} type={Type.Flat} color={Color.Inverse} size={Size.Xs}
            className="fe-drag-handle" aria-label={`Перетащить этап ${stage.title}`}
            title="Перетащите или используйте стрелки влево и вправо"
            onPointerDown={event => {
              if (event.button !== 0) return;
              event.preventDefault(); event.stopPropagation(); event.currentTarget.focus();
              const rect = event.currentTarget.closest('section')!.getBoundingClientRect();
              columnDrag.current = { id: stage.id, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, width: rect.width, height: rect.height, pointerId: event.pointerId, active: false, insertion: null };
              event.currentTarget.setPointerCapture(event.pointerId);
            }} onPointerMove={event => {
              const drag = columnDrag.current;
              if (!drag) return;
              if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
              drag.active = true;
              setDragged(drag.id);
              const board = event.currentTarget.closest<HTMLElement>('.fe-board')!;
              const bounds = board.getBoundingClientRect();
              if (event.clientX < bounds.left + 48) board.scrollLeft -= 20;
              if (event.clientX > bounds.right - 48) board.scrollLeft += 20;
              const columns = [...board.querySelectorAll<HTMLElement>('.fe-board-column')];
              let index = columns.findIndex(column => {
                const rect = column.getBoundingClientRect();
                return event.clientX < rect.left + rect.width / 2;
              });
              if (index < 0) index = stages.length;
              drag.insertion = index;
              setInsertion(index);
              const markerX = index === 0 ? columns[0].getBoundingClientRect().left + 2 : index === columns.length
                ? columns.at(-1)!.getBoundingClientRect().right + 16
                : (columns[index - 1].getBoundingClientRect().right + columns[index].getBoundingClientRect().left) / 2;
              setDragVisual({ id: drag.id, x: drag.left + event.clientX - drag.x,
                y: Math.max(8, Math.min(drag.top + event.clientY - drag.y, window.innerHeight - drag.height - 8)),
                width: drag.width, height: drag.height,
                markerX: Math.max(bounds.left + 2, Math.min(markerX, bounds.right - 2)), markerY: bounds.top, markerHeight: drag.height });
            }} onPointerUp={event => {
              const drag = columnDrag.current;
              if (drag?.active && drag.insertion !== null) {
                const source = stages.findIndex(item => item.id === drag.id);
                if (source >= 0) onMove(drag.id, drag.insertion > source ? drag.insertion - 1 : drag.insertion);
              }
              finishDrag();
              if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
            }} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag} onKeyDown={event => {
              if (columnDrag.current) {
                if (event.key === 'Escape') {
                  event.preventDefault(); const pointerId = columnDrag.current.pointerId; finishDrag();
                  if (event.currentTarget.hasPointerCapture(pointerId)) event.currentTarget.releasePointerCapture(pointerId);
                }
                return;
              }
              if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); onMove(stage.id, index - 1); }
              if (event.key === 'ArrowRight' && index < stages.length - 1) { event.preventDefault(); onMove(stage.id, index + 1); }
            }} />}
          title={editingId === stage.id ? <InlineStageName key={stage.id} stage={stage} stages={stages}
            onPreview={title => onPreviewRename(stage.id, title)} onCommit={title => onRename(stage.id, title)} onCancel={onFinishEditing} /> :
            <Button className="fe-stage-name" type={Type.Flat} color={Color.Inverse} size={Size.Xs} scaling={false}
              title="Переименовать этап" onClick={() => onEdit(stage)}>{stage.title}</Button>}
          trailing={<>{leadCounts[stage.id] > 0 && <Counter count={leadCounts[stage.id]} size={Size.Sm} variant={CounterVariant.Neutral} className="lab-preset-counter lab-kanban-column-count" />}
          <ButtonDrop iconOnly size={Size.Xs} type={Type.Flat} color={Color.Inverse} className="fe-stage-menu" items={[
            { value: 'edit', label: 'Переименовать', icon: Pencil, onClick: () => onEdit(stage) },
            { value: 'copy', label: 'Дублировать', icon: Copy, onClick: () => onAdd(index + 1, stage) },
            { value: 'add', label: 'Добавить этап справа', icon: Plus, onClick: () => onAdd(index + 1) },
            { value: 'add-before', label: 'Добавить этап слева', icon: Plus, onClick: () => onAdd(index) },
            { value: 'left', label: 'Переместить влево', icon: ArrowLeft, disabled: index === 0, onClick: () => onMove(stage.id, index - 1) },
            { value: 'right', label: 'Переместить вправо', icon: ArrowRight, disabled: index === stages.length - 1, onClick: () => onMove(stage.id, index + 1) },
            { value: 'delete', label: 'Удалить этап', icon: Trash2, disabled: stages.length === 1, onClick: () => onDelete(stage.id) },
          ]} /></>}>
        </KanbanColumn>
        {inserter(index + 1)}
      </Fragment>)}
      {!stages.length && <Button className="fe-add-stage" iconLeft={Plus} type={Type.Fill} color={Color.Brand} size={Size.Sm} onClick={() => onAdd(0)}>Добавить этап</Button>}
    </div>
    {dragVisual && draggedStage && createPortal(<div className="fe-drag-layer" aria-hidden="true">
      <div className="fe-column-drop-marker" style={{ left: dragVisual.markerX, top: dragVisual.markerY, height: dragVisual.markerHeight }} />
      <KanbanColumn className="fe-drag-preview" title={draggedStage.title}
        accent={stageAccent(draggedStage.color, stages.findIndex(stage => stage.id === draggedStage.id))}
        leading={<GripVertical size={16} />}
        trailing={leadCounts[draggedStage.id] > 0 ? <Counter count={leadCounts[draggedStage.id]} size={Size.Sm} variant={CounterVariant.Neutral} /> : undefined}
        style={{ left: dragVisual.x, top: dragVisual.y, width: dragVisual.width, height: dragVisual.height }} />
    </div>, document.body)}
  </div>;
}

