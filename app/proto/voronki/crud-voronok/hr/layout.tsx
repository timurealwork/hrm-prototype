import type { ReactNode } from 'react';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';

export default function FunnelsLayout({ children }: { children: ReactNode }) {
  return <LeadsLayout><AppShellKit>{children}</AppShellKit></LeadsLayout>;
}
