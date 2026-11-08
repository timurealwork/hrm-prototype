'use client';

import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelStatus } from '@/lib/hrm/funnels';
import { HRM_PROGRAMS } from '@/lib/hrm/programs';
import { availableTransferStages, transferCatalog } from '@/lib/hrm/transfer';
import { Choice } from './kit-field';

export type TransferDestinationSelection = { programId: string; funnelId: string };

export function FunnelTransferDestinationFields({ sourceId, value, onChange, allowStay = false }: {
  sourceId: string; value: TransferDestinationSelection;
  onChange: (value: TransferDestinationSelection) => void; allowStay?: boolean;
}) {
  const { state } = useHrm();
  const targets = transferCatalog(state).filter(funnel => funnel.id !== sourceId && funnelStatus(funnel) === 'active' &&
    funnel.canReceive !== false && availableTransferStages(funnel).some(stage => stage.id === funnel.startStageId));
  const programs = [...new Set(targets.map(funnel => funnel.programId))].map(id => ({
    value: id, label: HRM_PROGRAMS.find(program => program.id === id)?.title ?? id,
  }));
  return <>
    <Choice label="Программа" value={value.programId}
      options={allowStay ? [{ value: '', label: 'Оставить в текущей воронке' }, ...programs] : programs}
      onChange={programId => onChange({ programId, funnelId: '' })} />
    <Choice label="Воронка" value={value.funnelId} disabled={!value.programId}
      options={targets.filter(funnel => funnel.programId === value.programId)
        .map(funnel => ({ value: funnel.id, label: funnel.title }))}
      onChange={funnelId => onChange({ ...value, funnelId })} />
  </>;
}
