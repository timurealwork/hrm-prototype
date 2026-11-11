import { FunnelBuilder } from '@/components/design-lab/funnel-builder';

export default async function Page({ params }: { params: Promise<{ funnelId: string }> }) {
  const { funnelId } = await params;
  return <FunnelBuilder key={funnelId} id={funnelId} />;
}

