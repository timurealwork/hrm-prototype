'use client';

import { useState } from 'react';
import { Button, Color, ListItem, Popover, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check } from 'lucide-react';
import { funnelStatus, funnelStatusOptions, funnelStatuses, type FunnelStatus } from '@/lib/hrm/funnels';
import type { FunnelConfig } from '@/lib/hrm/model';

const statusColors: Record<FunnelStatus, Color> = { draft: Color.Inverse, active: Color.Positive, archived: Color.Danger };

export function FunnelStatusCell({ funnel, onChange }: { funnel: FunnelConfig; onChange: (status: FunnelStatus) => void }) {
  const [open, setOpen] = useState(false);
  const status = funnelStatus(funnel);
  const label = funnelStatuses[status];
  return <span className="lab-stage-trigger" onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <Popover open={open} onOpenChange={setOpen}>
      <Popover.Trigger>
        <Button type={Type.Flat} size={Size.Xs} color={statusColors[status]} scaling={false} className="lab-stage-button"
          aria-label={`Изменить статус воронки «${funnel.title}». Сейчас ${label}`}>
          <span className="lab-stage-value">{label}</span>
        </Button>
      </Popover.Trigger>
      <Popover.Content align="start" aria-label="Выбор статуса" className="lab-stage-popover">
        <Popover.Surface>
          {funnelStatusOptions(funnel).map(option => <ListItem key={option.value} selected={option.value === status}
            iconRight={option.value === status ? Check : undefined} onClick={() => {
              setOpen(false);
              if (option.value !== status) onChange(option.value);
            }}>
            <Button asChild type={Type.Flat} size={Size.Xs} color={statusColors[option.value]} scaling={false}>
              <span>{option.label}</span>
            </Button>
          </ListItem>)}
        </Popover.Surface>
      </Popover.Content>
    </Popover>
  </span>;
}
