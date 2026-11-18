'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Button, Color, Modal, Size, TabsOverflow, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { useInsidePageBack } from '@/components/hrm/inside-page-navigation';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { AutomationWorkspace } from './automation/workspace';
import { FunnelEditor } from './funnel-editor';
import { FunnelFields } from './funnel-fields';
import { FunnelDetailsDialog } from './funnel-details-dialog';
import { LAB_FUNNELS } from './navigation';
import './funnel-builder.css';

const tabs = [
  { value: 'stages', label: 'Этапы' },
  { value: 'graph', label: 'Переходы' },
  { value: 'fields', label: 'Поля' },
  { value: 'automation', label: 'Автоматизация' },
];

export function FunnelBuilder({ id }: { id: string }) {
  const { state } = useHrm();
  const router = useRouter();
  const params = useSearchParams();
  const requestedTab = params.get('tab');
  const tab = tabs.find(item => item.value === requestedTab)?.value ?? 'stages';
  const automationActive = tab === 'automation';
  const [visitedAutomation, setVisitedAutomation] = useState(automationActive);
  const [stagesDirty, setStagesDirty] = useState(false);
  const [automationDirty, setAutomationDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [settings, setSettings] = useState(false);
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null);
  const [automationToolbarHost, setAutomationToolbarHost] = useState<HTMLDivElement | null>(null);
  const back = useCallback(() => {
    if (stagesDirty || automationDirty) setLeaving(true);
    else router.replace(LAB_FUNNELS);
  }, [stagesDirty, automationDirty, router]);
  useInsidePageBack(back);
  useEffect(() => {
    if (automationActive) setVisitedAutomation(true);
  }, [automationActive]);
  const funnel = funnelCatalog(state).find(item => item.id === id);
  if (!funnel) return <Alert title="Воронка не найдена" type={Color.Warning} />;
  function selectTab(value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', value);
    window.history.replaceState(null, '', url);
  }
  return <div className="lab-workspace lab-workspace-kanban fb-builder" data-automation={tab === 'automation'}>
    <div className="fb-topbar">
      <TabsOverflow className="fb-tabs" aria-label="Разделы конструктора воронки" items={tabs} value={tab} onValueChange={selectTab} size={Size.Sm} />
      <div className="fb-editor-actions">
        <div ref={setToolbarHost} hidden={tab !== 'stages' && tab !== 'graph' && tab !== 'tunnels'} />
        <div ref={setAutomationToolbarHost} hidden={tab !== 'automation'} />
      </div>
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Этапы воронки" hidden={tab !== 'stages' && tab !== 'graph' && tab !== 'tunnels'}>
      <FunnelEditor id={id} embedded view={tab === 'tunnels' ? 'tunnels' : tab === 'graph' ? 'graph' : 'stages'} onSettings={tab === 'stages' ? () => setSettings(true) : undefined} toolbarHost={toolbarHost} onDirtyChange={setStagesDirty} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Поля воронки" hidden={tab !== 'fields'}>
      <FunnelFields funnelId={id} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Автоматизация воронки" hidden={tab !== 'automation'}>
      {(automationActive || visitedAutomation) && <AutomationWorkspace funnelId={id} processId={params.get('process') || undefined} active={automationActive} onDirtyChange={setAutomationDirty} toolbarHost={automationToolbarHost} />}
    </div>
    {settings && <FunnelDetailsDialog funnel={funnel} initialProject={funnel.programId} onClose={() => setSettings(false)} onSaved={() => setSettings(false)} />}
    {leaving && (
      <Modal
        open
        size={Size.Sm}
        title="Выйти без сохранения?"
        onOpenChange={setLeaving}
        bottomSlot={
          <div className="bp-modal-footer">
            <Button size={Size.Sm} type={Type.Flat} onClick={() => setLeaving(false)}>Остаться</Button>
            <Button size={Size.Sm} type={Type.Fill} color={Color.Danger} asChild>
              <Link replace href={LAB_FUNNELS}>Выйти без сохранения</Link>
            </Button>
          </div>
        }
      >
        <Text>Несохранённые изменения этапов или автоматизации будут потеряны. Переключение вкладок сохраняет черновики до выхода из конструктора.</Text>
      </Modal>
    )}
  </div>;
}
