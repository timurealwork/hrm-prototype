'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ProtoBar } from '@/components/develop/proto-bar';
import { ProtoDeviceProvider, useProtoDevice } from '@/components/develop/proto-device';
import { cn } from '@/lib/cn';

/** Имя вкладки — из заголовка экрана. До гидрации остаётся title макета. */
function ProtoTitle() {
  const pathname = usePathname();

  useEffect(() => {
    const apply = () => {
      const name = document.querySelector('main h1')?.textContent?.replace(/\s+/g, ' ').trim();
      document.title = name ? `${name} — HRM` : 'Прототип — HRM';
    };
    apply();
    const main = document.querySelector('main');
    if (!main) return;
    const obs = new MutationObserver(apply);
    obs.observe(main, { subtree: true, childList: true, characterData: true });
    return () => obs.disconnect();
  }, [pathname]);

  return null;
}

function Shell({ children }: { children: ReactNode }) {
  const { device, width } = useProtoDevice();
  const mobile = device === 'mobile';

  return <div className={cn('min-h-dvh bg-background text-foreground', mobile && 'bg-muted/50')}>
    <ProtoTitle />
    <ProtoBar />
    {mobile ? (
      <div className="flex justify-center px-3 py-4 sm:px-6 sm:py-6">
        <div
          className="min-h-[700px] overflow-x-hidden overflow-y-auto rounded-[1.75rem] border bg-background shadow-xl"
          style={{ width, maxWidth: '100%' }}
        >
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    ) : (
      <main className="min-w-0">{children}</main>
    )}
  </div>;
}

/** Оболочка `/proto`: десктоп на всю ширину или рамка телефона 375. */
export function ProtoShell({ children }: { children: ReactNode }) {
  return <ProtoDeviceProvider>
    <Shell>{children}</Shell>
  </ProtoDeviceProvider>;
}
