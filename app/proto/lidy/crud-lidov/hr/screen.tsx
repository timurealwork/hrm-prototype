import { LeadsLab } from '@/components/design-lab/leads-screen';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';

export default function LeadsScreen({ initialFunnelId, initialLeadId, initialVacancyId }: { initialFunnelId?: string; initialLeadId?: number; initialVacancyId?: string }) {
  return (
    <LeadsLayout>
      <AppShellKit>
        <LeadsLab key={`${initialFunnelId ?? 'default'}:${initialVacancyId ?? ''}`} initialFunnel={initialFunnelId} initialLead={initialLeadId} initialVacancyId={initialVacancyId} />
      </AppShellKit>
    </LeadsLayout>
  );
}
