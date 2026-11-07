'use client';

import { Monitor, Smartphone } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PROTO_DEVICE, type ProtoDevice } from '@/components/develop/proto-device';

/** Переключатель Десктоп / Телефон. */
export function ProtoDeviceToggle({
  device,
  onChange,
  className,
}: {
  device: ProtoDevice;
  onChange: (d: ProtoDevice) => void;
  className?: string;
}) {
  return <div className={cn('inline-flex rounded-lg border p-0.5', className)} role="group" aria-label="Устройство">
    {(['desktop', 'mobile'] as const).map(id => {
      const meta = PROTO_DEVICE[id];
      const Icon = id === 'desktop' ? Monitor : Smartphone;
      const on = device === id;
      return <button key={id} type="button" aria-pressed={on} title={`${meta.label} ${meta.width}px`}
        onClick={() => onChange(id)}
        className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium', on ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground')}>
        <Icon className="size-3.5" />
        <span className="hidden sm:inline">{meta.label}</span>
      </button>;
    })}
  </div>;
}
