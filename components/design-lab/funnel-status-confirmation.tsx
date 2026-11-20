'use client';

import { useState } from 'react';
import { Alert, Button, Color, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelStatus, type FunnelStatus } from '@/lib/hrm/funnels';
import type { FunnelTransferPlan } from '@/lib/hrm/transfer';
import { FunnelTransferDestinationFields } from './funnel-transfer-destination';

export function FunnelStatusConfirmation({ id, status, onCancel, onConfirm }: {
  id: string; status: FunnelStatus; onCancel: () => void; onConfirm: (transfer?: FunnelTransferPlan) => void;
}) {
  const { state } = useHrm();
  const [error, setError] = useState('');
  const [destination, setDestination] = useState({ programId: '', funnelId: '' });
  const funnel = state.funnels.find(item => item.id === id);
  const leadIds = Object.values(state.leads).filter(lead => lead.funnelId === id && lead.active).map(lead => lead.id);
  const archiving = status === 'archived';
  const moving = archiving && !!destination.programId;
  const action = archiving ? 'Архивировать' : 'Активировать';
  const heading = funnel ? `${action} «${funnel.title}»?` : `${action} воронку?`;
  const submitLabel = moving ? 'Перенести и архивировать' : archiving ? 'Архивировать' : 'Активировать';

  function confirm() {
    try { onConfirm(moving ? { funnelId: destination.funnelId, leadIds } : undefined); }
    catch (cause) { setError((cause as Error).message); }
  }

  return <Modal open size={Size.Sm} {...{ ariaLabel: heading }}
    title={<Text variant="h4" weight="bold">{heading}</Text>}
    onOpenChange={open => { if (!open) onCancel(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button autoFocus size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onCancel}>Отмена</Button>
      <Button size={Size.Sm} color={archiving ? Color.Danger : Color.Brand}
        disabled={!funnel || (moving && (!leadIds.length || !destination.funnelId))} onClick={confirm}>{submitLabel}</Button>
    </div>}>
    <div className="lab-stack">
      {archiving && leadIds.length > 0 && <>
        <FunnelTransferDestinationFields sourceId={id} value={destination} allowStay
          onChange={value => { setDestination(value); setError(''); }} />
      </>}
      {funnel && funnelStatus(funnel) === 'draft' && <Text>После смены статуса вернуться в черновик нельзя.</Text>}
      {(error || !funnel) && <Alert className="lab-inline-alert" title={error || 'Воронка не найдена.'} type={Color.Danger} role="alert" />}
    </div>
  </Modal>;
}
