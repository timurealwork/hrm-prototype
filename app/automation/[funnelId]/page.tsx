import { AutomationWorkspace } from '@/components/design-lab/automation/workspace';

export default async function Page({ params, searchParams }: {
  params: Promise<{ funnelId: string }>;
  searchParams: Promise<{ process?: string }>;
}) {
  const [{ funnelId }, { process }] = await Promise.all([params, searchParams]);
  return <AutomationWorkspace funnelId={funnelId} processId={process} />;
}
