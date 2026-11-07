'use client';

/** Контент раздела с мягким входом при смене пути — оболочка AppShellKit снаружи не мигает. */

import { type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export function ProtoPage({
  children,
  className,
  pageKey,
}: {
  children: ReactNode;
  className?: string;
  /** Явный ключ анимации; по умолчанию — pathname. */
  pageKey?: string;
}) {
  const path = usePathname() ?? '';
  return (
    <div
      key={pageKey ?? path}
      data-hrm-page
      className={cn('flex min-h-0 min-w-0 flex-1 flex-col', className)}
    >
      {children}
    </div>
  );
}
