'use client';

import { useState, type DragEvent, type ReactNode } from 'react';
import { Color, IconButton, Size, Text } from '@games-alabuga/ui-kit-dev-redesign';
import { GripVertical } from 'lucide-react';

type SettingsItem = { id: string; label: string; movable?: boolean };
type DropTarget = { id: string; edge: 'before' | 'after' };

function dropEdge(event: DragEvent<HTMLElement>) {
  const bounds = event.currentTarget.getBoundingClientRect();
  return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
}

export function SettingsOrderList({ label, items, onReorder, renderItem }: {
  label: string;
  items: SettingsItem[];
  onReorder: (ids: string[]) => void;
  renderItem: (item: SettingsItem, grip: ReactNode) => ReactNode;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const order = items.filter(item => item.movable !== false).map(item => item.id);

  function move(id: string, target: string | undefined, edge: DropTarget['edge']) {
    if (!target || target === id || !order.includes(id) || !order.includes(target)) return;
    const next = order.filter(key => key !== id);
    const position = next.indexOf(target) + Number(edge === 'after');
    next.splice(position, 0, id);
    onReorder(next);
    setAnnouncement(`${items.find(item => item.id === id)?.label} — позиция ${position + 1}`);
  }

  function endDrag() {
    setDragging(null);
    setDropTarget(null);
  }

  return <>
    <div className="lab-settings-list" role="list" aria-label={label}>
      {items.map(item => {
        const { id, label: itemLabel } = item;
        const index = order.indexOf(id);
        const grip = index < 0 ? <span className="lab-settings-grip" aria-hidden="true" /> :
          <IconButton className="lab-settings-grip" icon={GripVertical} iconSize={16} type="icon" color={Color.Secondary} size={Size.Xs} draggable
            aria-label={`Изменить порядок: ${itemLabel}`} aria-keyshortcuts="ArrowUp ArrowDown"
            onKeyDown={event => {
              if (event.key === 'ArrowUp') {
                event.preventDefault();
                move(id, order[index - 1], 'before');
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                move(id, order[index + 1], 'after');
              }
            }}
            onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', id);
              setDragging(id);
            }} onDragEnd={endDrag} />;
        return <div key={id} role="listitem" className="lab-settings-row" data-dragging={dragging === id || undefined}
          data-drop-edge={dropTarget?.id === id ? dropTarget.edge : undefined}
          onDragOver={event => {
            if (!dragging || dragging === id || index < 0) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            const edge = dropEdge(event);
            if (dropTarget?.id !== id || dropTarget.edge !== edge) setDropTarget({ id, edge });
          }}
          onDragLeave={event => {
            if (dropTarget?.id === id && !event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null);
          }}
          onDrop={event => {
            if (!dragging || index < 0) return;
            event.preventDefault();
            move(dragging, id, dropEdge(event));
            endDrag();
          }}>
          {renderItem(item, grip)}
        </div>;
      })}
    </div>
    <Text className="sr-only" role="status" aria-live="polite">{announcement}</Text>
  </>;
}
