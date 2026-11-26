import type { ReactNode } from 'react';
import ProtoLayout from '../proto/layout';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';
import { RequestsScreen } from '@/components/requests/requests-screen';

export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <ProtoLayout>
      <LeadsLayout>
        <AppShellKit>
          <RequestsScreen />
          {children}
        </AppShellKit>
      </LeadsLayout>
    </ProtoLayout>
  );
}
