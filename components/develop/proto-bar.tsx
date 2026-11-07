'use client';

import { ProtoDeviceToggle } from './proto-device-toggle';
import { useProtoDevice } from './proto-device';

export function ProtoBar() {
  const { device, setDevice } = useProtoDevice();
  return (
    <div className="fixed bottom-4 right-4 z-30 rounded-lg bg-background text-foreground shadow-sm" data-proto-only>
      <ProtoDeviceToggle device={device} onChange={setDevice} />
    </div>
  );
}
