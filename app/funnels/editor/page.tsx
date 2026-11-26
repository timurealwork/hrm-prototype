'use client';

import { useSearchParams } from 'next/navigation';
import { FunnelBuilder } from '@/components/design-lab/funnel-builder';

export default function Page() {
  const funnelId = useSearchParams().get('funnel') ?? '';
  return <FunnelBuilder key={funnelId} id={funnelId} />;
}
