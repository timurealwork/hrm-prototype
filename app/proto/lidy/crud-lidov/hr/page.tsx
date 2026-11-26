import LeadsScreen from './screen';

export default async function Page({ searchParams }: { searchParams: Promise<{ funnel?: string; lead?: string; vacancy?: string }> }) {
  const params = await searchParams;
  const id = params.lead ? Number(params.lead) : undefined;
  return <LeadsScreen initialFunnelId={params.funnel} initialLeadId={id !== undefined && Number.isSafeInteger(id) && id > 0 ? id : undefined} initialVacancyId={params.vacancy} />;
}
