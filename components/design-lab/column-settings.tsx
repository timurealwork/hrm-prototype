'use client';

import { useRef, useState } from 'react';
import { Button, Color, ListItem, Modal, ModalType, SearchAutocomplete, Segmented, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';

type ColumnOption = { id: string; label: string };
const priorityColumns = ['name', 'telegram', 'phone'];

/** Mounted only while open, so cancelling always discards the draft. */
export function ColumnSettings({ options, value, onClose, onApply }: {
  options: ColumnOption[];
  value: string[];
  onClose: () => void;
  onApply: (ids: string[]) => void;
}) {
  const [order, setOrder] = useState(() => [...new Set([...value, ...options.map(option => option.id)])]
    .filter(id => options.some(option => option.id === id)));
  const [visible, setVisible] = useState(() => new Set(value));
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'visibility' | 'order'>('visibility');
  const activeOrder = order.filter(id => visible.has(id));
  const visibilityOrder = [...priorityColumns.filter(id => order.includes(id)), ...order.filter(id => !priorityColumns.includes(id))];
  const shown = mode === 'order' ? activeOrder : visibilityOrder.filter(id =>
    options.find(option => option.id === id)!.label.toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')));
  const dragged = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; edge: 'before' | 'after' } | null>(null);
  const [announcement, setAnnouncement] = useState('');

  function move(id: string, target: string, edge = order.indexOf(id) < order.indexOf(target) ? 'after' : 'before') {
    if (id === target) return;
    setOrder(previous => {
      const next = previous.filter(key => key !== id);
      next.splice(next.indexOf(target) + Number(edge === 'after'), 0, id);
      return next;
    });
    setAnnouncement(`${options.find(option => option.id === id)?.label}: позиция ${activeOrder.indexOf(target) + 1}`);
  }

  function endDrag() {
    dragged.current = null;
    setDragging(null);
    setDropTarget(null);
  }

  return <Modal open type={ModalType.iceBox} title="Настройка таблицы" size={Size.Sm}
    onOpenChange={open => { if (!open) onClose(); }}
    actionSlot={<div className="lab-column-actions">
      <Button type={Type.Ghost} size={Size.Sm} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} disabled={!activeOrder.length} onClick={() => onApply(order.filter(id => visible.has(id)))}>Сохранить</Button>
    </div>}>
    <div className="lab-stack">
    <div role="tablist" aria-label="Настройка столбцов">
      <Segmented size={Size.Sm} value={mode} onChange={setMode} options={[{ value: 'visibility', label: 'Включение' }, { value: 'order', label: 'Порядок' }]} />
    </div>
    {mode === 'visibility' && <SearchAutocomplete aria-label="Поиск столбцов" placeholder="Найти столбец" value={query} onValueChange={setQuery} />}
    <div className="lab-column-settings" role="list" aria-label="Столбцы таблицы">
      {shown.map(id => {
        const index = activeOrder.indexOf(id);
        const label = options.find(option => option.id === id)!.label;
        const row = <div key={id} role="listitem" className={mode === 'order' ? 'lab-column-option' : 'lab-column-toggle'} data-column-id={id}
          draggable={mode === 'order'} data-dragging={dragging === id || undefined}
          data-drop-edge={dropTarget?.id === id ? dropTarget.edge : undefined}
          onDragStart={event => {
            dragged.current = id; setDragging(id);
            event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id);
          }}
          onDragEnd={endDrag}
          onDragOver={event => {
            if (mode !== 'order' || !dragged.current) return;
            event.preventDefault(); event.dataTransfer.dropEffect = 'move';
            if (dragged.current === id) { setDropTarget(null); return; }
            const bounds = event.currentTarget.getBoundingClientRect();
            setDropTarget({ id, edge: event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after' });
          }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null); }}
          onDrop={event => {
            event.preventDefault();
            if (mode === 'order' && dragged.current && dropTarget?.id === id) move(dragged.current, id, dropTarget.edge);
            endDrag();
          }}>
          {mode === 'order' && <span className="lab-column-grip" aria-hidden="true"><GripVertical size={16} /></span>}
          {mode === 'visibility' ? <ListItem size={Size.Sm} wrapText={false} checkbox selected={visible.has(id)} visualSelected={false} hideSelectedOutline
            aria-label={label} aria-pressed={visible.has(id)}
            onClick={() => setVisible(previous => {
              const next = new Set(previous);
              if (next.has(id)) next.delete(id); else next.add(id);
              return next;
            })}>{label}</ListItem> : <span>{label}</span>}
          {mode === 'order' && <>{index > 0 ? <Button className="lab-column-chevron" size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={ChevronUp}
            aria-label={`Выше: ${label}`} onClick={() => move(id, activeOrder[index - 1])} /> : <span />}
          {index < activeOrder.length - 1 ? <Button size={Size.Sm} type={Type.Ghost} color={Color.Inverse} className="lab-column-chevron" iconOnly={ChevronDown}
            aria-label={`Ниже: ${label}`} onClick={() => move(id, activeOrder[index + 1])} /> : <span />}</>}
        </div>;
        return mode === 'order' ? <ListItem key={id} asChild size={Size.Sm} wrapText={false}>{row}</ListItem> : row;
      })}
    </div>
    {!shown.length && <Text role="status">Столбцы не найдены</Text>}
    </div>
    <Text className="sr-only" role="status" aria-live="polite">{announcement}</Text>
  </Modal>;
}
