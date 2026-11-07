import { LeadsLab } from '@/components/design-lab/leads-screen';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';

export default function LeadsScreen({ initialFunnelId, initialLeadId }: { initialFunnelId?: string; initialLeadId?: number }) {
  return (
    <LeadsLayout>
      <AppShellKit>
        <LeadsLab key={initialFunnelId ?? 'default'} initialFunnel={initialFunnelId} initialLead={initialLeadId} />
      </AppShellKit>
    </LeadsLayout>
  );
}
