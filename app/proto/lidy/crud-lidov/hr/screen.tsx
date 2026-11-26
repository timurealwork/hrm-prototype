'use client';

import { useSearchParams } from 'next/navigation';
import { LeadsLab } from '@/components/design-lab/leads-screen';
import { LeadsLayout } from '@/components/design-lab/leads-layout';
import { AppShellKit } from '@/components/hrm/app-shell-kit';

export default function LeadsScreen() {
  const params = useSearchParams();
  const initialFunnelId = params.get('funnel') ?? undefined;
  const initialVacancyId = params.get('vacancy') ?? undefined;
  const lead = Number(params.get('lead'));
  const initialLeadId = Number.isSafeInteger(lead) && lead > 0 ? lead : undefined;
  return (
    <LeadsLayout>
      <AppShellKit>
        <LeadsLab key={`${initialFunnelId ?? 'default'}:${initialVacancyId ?? ''}`} initialFunnel={initialFunnelId} initialLead={initialLeadId} initialVacancyId={initialVacancyId} />
      </AppShellKit>
    </LeadsLayout>
  );
}
