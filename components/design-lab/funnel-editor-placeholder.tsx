'use client';

import Link from 'next/link';
import { Alert, Button, Color, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { HRM_PROGRAMS } from '@/lib/hrm/programs';
import { LAB_FUNNELS } from './navigation';

export function FunnelEditorPlaceholder({ id }: { id: string }) {
  const { state } = useHrm();
  const funnel = funnelCatalog(state).find(item => item.id === id);
  const project = HRM_PROGRAMS.find(item => item.id === funnel?.programId)?.title;

  return <div className="lab-empty lab-stack">
    <div>
      <Button asChild size={Size.Sm} type={Type.Flat} color={Color.Inverse}>
        <Link href={LAB_FUNNELS}>К списку воронок</Link>
      </Button>
    </div>
    {funnel ? <>
      <Text as="h1" variant="h4" weight="bold">{funnel.title}</Text>
      {project && <Text>{project}</Text>}
      {funnel.description && <Text>{funnel.description}</Text>}
      <Alert className="lab-inline-alert" title="Здесь будет графический редактор воронки" />
    </> : <Alert className="lab-inline-alert" title="Воронка не найдена" type={Color.Warning} role="alert" />}
  </div>;
}
