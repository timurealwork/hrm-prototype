'use client';

import { useState } from 'react';
import { Alert, Button, Color, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { FunnelConfig } from '@/lib/hrm/model';
import { transferFunnelLeads } from '@/lib/hrm/transfer';
import { FunnelTransferDestinationFields } from './funnel-transfer-destination';

export function FunnelTransferDialog({ source, onClose, onTransferred }: {
  source: FunnelConfig; onClose: () => void; onTransferred: (count: number) => void;
}) {
  const { state, transact } = useHrm();
  const [destination, setDestination] = useState({ programId: '', funnelId: '' });
  const [error, setError] = useState('');
  const leads = Object.values(state.leads).filter(lead => lead.funnelId === source.id && lead.active);
  const canSubmit = !!leads.length && !!destination.funnelId;
  const heading = 'Перенести лидов из архива';

  function submit() {
    if (!canSubmit) return;
    try {
      transact(next => {
        if (!next.funnels.find(funnel => funnel.id === source.id)?.archived) {
          throw new Error('Статус исходной воронки изменился.');
        }
        transferFunnelLeads(next, source.id, { funnelId: destination.funnelId, leadIds: leads.map(lead => lead.id) });
      });
      onTransferred(leads.length);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return <Modal open size={Size.Sm} {...{ ariaLabel: heading }} title={<Text variant="h4" weight="bold">{heading}</Text>}
    onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions">
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} disabled={!canSubmit} onClick={submit}>Перенести</Button>
    </div>}>
    <div className="lab-stack">
      <Text>{source.title}</Text>
      {error && <Alert className="lab-inline-alert" title={error} type={Color.Warning} role="alert" />}
      {!!leads.length && <FunnelTransferDestinationFields sourceId={source.id} value={destination}
        onChange={value => { setDestination(value); setError(''); }} />}
    </div>
  </Modal>;
}
