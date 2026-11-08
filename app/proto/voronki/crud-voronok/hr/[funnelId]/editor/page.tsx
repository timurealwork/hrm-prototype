import { FunnelEditor } from '@/components/design-lab/funnel-editor';

export default async function Page({ params }: { params: Promise<{ funnelId: string }> }) {
  const { funnelId } = await params;
  return <FunnelEditor id={funnelId} />;
}

