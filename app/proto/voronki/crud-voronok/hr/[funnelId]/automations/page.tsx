import { AutomationWorkspace } from '@/components/design-lab/automation/workspace';

export default async function Page({ params }: { params: Promise<{ funnelId: string }> }) {
  const { funnelId } = await params;
  return <AutomationWorkspace funnelId={funnelId} />;
}
