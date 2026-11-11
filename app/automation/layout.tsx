import type { ReactNode } from 'react';
import ProtoLayout from '../proto/layout';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';

export default function AutomationLayout({ children }: { children: ReactNode }) {
  return <ProtoLayout><LeadsLayout><AppShellKit>{children}</AppShellKit></LeadsLayout></ProtoLayout>;
}
