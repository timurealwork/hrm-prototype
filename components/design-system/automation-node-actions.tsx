'use client';

import { Color, IconButton, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Trash2 } from 'lucide-react';

export function AutomationNodeActions({ disabled, onDelete }: { disabled?: boolean; onDelete: () => void }) {
  return <div className="automation-node-actions nodrag nopan" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
    <IconButton icon={Trash2} iconSize={16} size={Size.Sm} type={Type.Flat} color={Color.Danger} disabled={disabled} aria-label="Удалить ноду" title="Удалить ноду" onClick={onDelete} />
  </div>;
}
