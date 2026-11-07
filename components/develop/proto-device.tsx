'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ProtoDevice = 'desktop' | 'mobile';

export const PROTO_DEVICE = {
  desktop: { id: 'desktop' as const, width: 1512, height: 800, label: 'Десктоп' },
  mobile: { id: 'mobile' as const, width: 375, height: 700, label: 'Телефон' },
};

const STORAGE = 'hrm:proto-device';
const EVENT = 'hrm:proto-device';

type Ctx = { device: ProtoDevice; setDevice: (d: ProtoDevice) => void; width: number; height: number };

const ProtoDeviceContext = createContext<Ctx | null>(null);

function readInitial(): ProtoDevice {
  if (typeof window === 'undefined') return 'desktop';
  const q = new URLSearchParams(window.location.search).get('device');
  if (q === 'mobile' || q === 'desktop') return q;
  try {
    const saved = localStorage.getItem(STORAGE);
    if (saved === 'mobile' || saved === 'desktop') return saved;
  } catch { /* ignore */ }
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function writeDevice(d: ProtoDevice) {
  try { localStorage.setItem(STORAGE, d); } catch { /* ignore */ }
  if (window.location.pathname.startsWith('/proto')) {
    const url = new URL(window.location.href);
    if (d === 'desktop') url.searchParams.delete('device');
    else url.searchParams.set('device', 'mobile');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: d }));
}

/** Провайдер устройства для `/proto` — десктоп 1512 / телефон 375. */
export function ProtoDeviceProvider({ children }: { children: ReactNode }) {
  const [device, setDeviceState] = useState<ProtoDevice>('desktop');

  useEffect(() => {
    setDeviceState(readInitial());
    const onExt = (e: Event) => {
      const d = (e as CustomEvent<ProtoDevice>).detail;
      if (d === 'mobile' || d === 'desktop') setDeviceState(d);
    };
    window.addEventListener(EVENT, onExt);
    return () => window.removeEventListener(EVENT, onExt);
  }, []);

  const setDevice = useCallback((d: ProtoDevice) => {
    setDeviceState(d);
    writeDevice(d);
  }, []);

  const value = useMemo(() => ({
    device,
    setDevice,
    width: PROTO_DEVICE[device].width,
    height: PROTO_DEVICE[device].height,
  }), [device, setDevice]);

  return <ProtoDeviceContext.Provider value={value}>{children}</ProtoDeviceContext.Provider>;
}

export function useProtoDevice(): Ctx {
  const ctx = useContext(ProtoDeviceContext);
  if (!ctx) throw new Error('useProtoDevice вне ProtoDeviceProvider');
  return ctx;
}

