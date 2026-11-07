import { FunnelEditorPlaceholder } from '@/components/design-lab/funnel-editor-placeholder';

export default async function Page({ params }: { params: Promise<{ funnelId: string }> }) {
  const { funnelId } = await params;
  return <FunnelEditorPlaceholder id={funnelId} />;
}
