'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button, Color, Size, TabsOverflow, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { useInsidePageBack } from '@/components/hrm/inside-page-navigation';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { AutomationWorkspace } from './automation/workspace';
import { FunnelEditor } from './funnel-editor';
import { FunnelFields } from './funnel-fields';
import { FunnelDetailsDialog } from './funnel-details-dialog';
import { funnelLeadsHref, LAB_FUNNELS } from './navigation';
import './funnel-builder.css';

const tabs = [
  { value: 'graph', label: 'Этапы и переходы' },
  { value: 'fields', label: 'Поля' },
  { value: 'automation', label: 'Автоматизация' },
];

export function FunnelBuilder({ id }: { id: string }) {
  const { state } = useHrm();
  const router = useRouter();
  const params = useSearchParams();
  const requestedTab = params.get('tab');
  const tab = tabs.find(item => item.value === requestedTab)?.value ?? 'graph';
  const graphActive = tab === 'graph';
  const automationActive = tab === 'automation';
  const [visitedAutomation, setVisitedAutomation] = useState(automationActive);
  const [settings, setSettings] = useState(false);
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null);
  const [automationToolbarHost, setAutomationToolbarHost] = useState<HTMLDivElement | null>(null);
  const back = useCallback(() => router.replace(LAB_FUNNELS), [router]);
  useInsidePageBack(back);
  useEffect(() => {
    if (automationActive) setVisitedAutomation(true);
  }, [automationActive]);
  const funnel = funnelCatalog(state).find(item => item.id === id);
  if (!funnel) return <Text as="p" role="status">Воронка не найдена.</Text>;
  function selectTab(value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', value);
    window.history.replaceState(null, '', url);
  }
  return <div className="lab-workspace lab-workspace-kanban fb-builder" data-automation={tab === 'automation'}>
    <div className="fb-topbar">
      <TabsOverflow className="fb-tabs" aria-label="Разделы конструктора воронки" items={tabs} value={tab} onValueChange={selectTab} size={Size.Sm} />
      <div className="fb-editor-actions">
        {!funnel.archived && Object.values(state.leads).some(lead => lead.funnelId === id) && (
          <Button asChild type={Type.Flat} color={Color.Secondary} size={Size.Sm}><Link href={funnelLeadsHref(id)}>Лиды</Link></Button>
        )}
        <div ref={setToolbarHost} hidden={!graphActive} />
        <div ref={setAutomationToolbarHost} hidden={tab !== 'automation'} />
      </div>
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Этапы и переходы" hidden={!graphActive}>
      <FunnelEditor id={id} embedded view="graph" onSettings={() => setSettings(true)} toolbarHost={toolbarHost} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Поля воронки" hidden={tab !== 'fields'}>
      <FunnelFields funnelId={id} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Автоматизация воронки" hidden={tab !== 'automation'}>
      {(automationActive || visitedAutomation) && <AutomationWorkspace funnelId={id} processId={params.get('process') || undefined} active={automationActive} toolbarHost={automationToolbarHost} />}
    </div>
    {settings && <FunnelDetailsDialog funnel={funnel} initialProject={funnel.programId} onClose={() => setSettings(false)} onSaved={() => setSettings(false)} />}
  </div>;
}
