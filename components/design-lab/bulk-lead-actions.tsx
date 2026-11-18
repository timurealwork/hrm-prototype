'use client';

import { useState } from 'react';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import type { LeadAction } from './lead-model';
import { FilterSelect } from './filter-select';
import { ResponsiblePicker } from './responsible-picker';


type BulkAction = Exclude<LeadAction, 'archive'>;

export function BulkLeadActions({ hasActive, hasArchived, statusOptions, owners, onApply }: {
  hasActive: boolean; hasArchived: boolean; statusOptions: { value: string; label: string }[]; owners: string[];
  onApply: (kind: BulkAction, value: string) => void;
}) {
  const [kind, setKind] = useState<BulkAction>();
  const [value, setValue] = useState<string>();
  const options = kind === 'stage' ? statusOptions : [];
  const targetLabel = kind === 'stage' ? 'Выберите статус' : 'Не выбрано';

  return <div className="lab-bulk-controls">
    <FilterSelect size={Size.Xs} placeholder="Действие" contentClassName="lab-bulk-action-menu" value={kind ?? null} onChange={next => {
      if (next !== kind) { setKind(next as BulkAction); setValue(undefined); }
    }} options={[
      ...(hasActive ? [
        { value: 'owner', label: 'Назначить ответственного' },
        { value: 'stage', label: 'Изменить статус' },
      ] as const : []),
      ...(hasArchived ? [
        { value: 'restore', label: 'Восстановить' },
      ] as const : []),
    ]} />
    {kind === 'owner' ? <ResponsiblePicker value={value} options={owners}
      ariaLabel={`Ответственный: ${value === undefined ? 'Выберите' : value || 'Не назначен'}`} onChange={setValue} />
      : kind !== 'restore' && <FilterSelect size={Size.Xs} placeholder={targetLabel} value={value ?? null} onChange={setValue} disabled={!options.length}
        options={options} />}
    <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} disabled={!kind || (value === undefined && kind !== 'restore')}
      onClick={() => { if (kind) onApply(kind, value ?? ''); }}>Применить</Button>
  </div>;
}
