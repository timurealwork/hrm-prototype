import { redirect } from 'next/navigation';
import { automationEditorHref } from '@/components/design-lab/navigation';

export default async function Page({ params, searchParams }: {
  params: Promise<{ funnelId: string }>;
  searchParams: Promise<{ process?: string }>;
}) {
  const [{ funnelId }, { process }] = await Promise.all([params, searchParams]);
  redirect(automationEditorHref(funnelId, process));
}
