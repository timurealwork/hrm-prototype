'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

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

export function ProtoShell({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-background text-foreground">
    <ProtoTitle />
    <main className="min-w-0">{children}</main>
  </div>;
}
