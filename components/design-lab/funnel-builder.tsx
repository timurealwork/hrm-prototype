'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Button, Color, Modal, Size, TabsOverflow, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ArrowLeft } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { allPrograms } from '@/components/hrm/hr-program';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { AutomationWorkspace } from './automation/workspace';
import { FunnelEditor } from './funnel-editor';
import { FunnelFields } from './funnel-fields';
import { funnelEditorHref, LAB_FUNNELS } from './navigation';
import './funnel-builder.css';

const tabs = [
  { value: 'stages', label: 'Этапы' },
  { value: 'fields', label: 'Поля' },
  { value: 'automation', label: 'Автоматизация' },
];

export function FunnelBuilder({ id }: { id: string }) {
  const { state } = useHrm();
  const router = useRouter();
  const params = useSearchParams();
  const [stagesDirty, setStagesDirty] = useState(false);
  const [automationDirty, setAutomationDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const funnel = funnelCatalog(state).find(item => item.id === id);
  const tab = tabs.some(tab => tab.value === params.get('tab')) ? params.get('tab')! : 'stages';
  if (!funnel) return <Alert title="Воронка не найдена" type={Color.Warning} />;
  function selectTab(value: string) {
    const next = new URLSearchParams(params.toString()); next.set('tab', value);
    router.replace(`${funnelEditorHref(id)}?${next}`, { scroll: false });
  }
  return <div className="fb-builder" data-automation={tab === 'automation'}>
    <div className="fb-navigation">
    <header className="fb-header">
      <Button size={Size.Sm} type={Type.Flat} iconLeft={ArrowLeft} aria-label="Назад к воронкам" onClick={() => { if (stagesDirty || automationDirty) setLeaving(true); else router.push(LAB_FUNNELS); }}>Назад</Button>
      <Text as="h1" variant="h4" weight="bold">{funnel.title}</Text>
      <Text variant="c2">Процесс: {allPrograms().find(program => program.id === funnel.programId)?.title ?? 'Недоступен'}</Text>
    </header>
    <TabsOverflow className="fb-tabs" aria-label="Разделы конструктора воронки" items={tabs} value={tab} onValueChange={selectTab} size={Size.Sm} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Этапы воронки" hidden={tab !== 'stages'}>
      <FunnelEditor id={id} embedded onDirtyChange={setStagesDirty} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Поля воронки" hidden={tab !== 'fields'}>
      <FunnelFields funnelId={id} />
    </div>
    <div className="fb-panel" role="tabpanel" aria-label="Автоматизация воронки" hidden={tab !== 'automation'}>
      <AutomationWorkspace funnelId={id} processId={params.get('process') || undefined} active={tab === 'automation'} onDirtyChange={setAutomationDirty} />
    </div>
    {leaving && <Modal open title="Выйти без сохранения?" onOpenChange={setLeaving} bottomSlot={<div className="lab-actions"><Button type={Type.Flat} onClick={() => setLeaving(false)}>Остаться</Button><Button asChild color={Color.Danger}><Link href={LAB_FUNNELS}>Выйти без сохранения</Link></Button></div>}>
      <Text>Несохранённые изменения этапов или автоматизации будут потеряны. Переключение вкладок сохраняет черновики до выхода из конструктора.</Text>
    </Modal>}
  </div>;
}
