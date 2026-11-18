'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Pencil } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { alertController, Button, Color, Modal, Size, Text, TextColor, TextVariant, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { editorDraft, editorFingerprint, graphErrors, saveEditor, syncStages, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { FunnelConfig, StageDefinition } from '@/lib/hrm/model';
import { LAB_FUNNELS } from './navigation';
import { Choice } from './kit-field';
import { FunnelGraph } from './funnel-graph';
import { FunnelStageBoard } from './funnel-stage-board';
import { FunnelTunnels } from './funnel-tunnels';
import './funnel-editor.css';

function draftContentFingerprint(draft: EditorDraft) {
  return JSON.stringify({ ...draft, graph: { ...draft.graph, viewport: undefined } });
}

export function FunnelEditor({ id, embedded = false, onDirtyChange, toolbarHost, view = 'stages', onRequestStages, onSettings }: { id: string; embedded?: boolean; onDirtyChange?: (dirty: boolean) => void; toolbarHost?: HTMLElement | null; view?: 'stages' | 'graph' | 'tunnels'; onRequestStages?: () => void; onSettings?: () => void }) {
  const { state } = useHrm();
  const funnel = funnelCatalog(state).find(item => item.id === id);
  if (!funnel) return <div className="fe-stack">
    <Text as="p" role="alert" variant={TextVariant.B2} color={TextColor.Warning}>Воронка не найдена</Text>
    <Button asChild size={Size.Sm} type={Type.Flat} color={Color.Secondary}><Link href={LAB_FUNNELS}>К списку воронок</Link></Button>
  </div>;
  return <Editor key={id} funnel={funnel} embedded={embedded} onDirtyChange={onDirtyChange} toolbarHost={toolbarHost} mode={view} onRequestStages={onRequestStages} onSettings={onSettings} />;
}

function Editor({ funnel, embedded, onDirtyChange, toolbarHost, mode, onRequestStages, onSettings }: { funnel: FunnelConfig; embedded: boolean; onDirtyChange?: (dirty: boolean) => void; toolbarHost?: HTMLElement | null; mode: 'stages' | 'graph' | 'tunnels'; onRequestStages?: () => void; onSettings?: () => void }) {
  const router = useRouter();
  const { state, transact } = useHrm();
  const [baseDraft, setBaseDraft] = useState<EditorDraft>(() => editorDraft(funnel));
  const [baseline, setBaseline] = useState(() => draftContentFingerprint(baseDraft));
  const expected = useRef(editorFingerprint(funnel));
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const draft = editing ? { ...baseDraft, stages: baseDraft.stages.map(stage => stage.id === editing.id ? { ...stage, title: editing.title } : stage) } : baseDraft;
  const editingError = editing && (!editing.title.trim() || draft.stages.some(stage => stage.id !== editing.id && stage.title.trim() === editing.title.trim()));
  const [deleting, setDeleting] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [leaveHref, setLeaveHref] = useState(LAB_FUNNELS);
  const [pendingLink, setPendingLink] = useState(false);
  const dirty = draftContentFingerprint(draft) !== baseline;
  useEffect(() => { onDirtyChange?.(dirty || pendingLink); }, [dirty, pendingLink, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [dirty]);
  useEffect(() => {
    if (mode !== 'graph') setPendingLink(false);
    else setEditing(null);
  }, [mode]);
  function change(next: EditorDraft) {
    if (JSON.stringify(next) === JSON.stringify(baseDraft)) return;
    setBaseDraft(next);
  }
  function add(index: number, source?: StageDefinition) {
    const stages = [...draft.stages];
    let title = source ? source.title.slice(0, 92) + ' (копия)' : 'Новый этап';
    let suffix = 2;
    const base = title;
    while (stages.some(stage => stage.title === title)) {
      const ending = ' ' + suffix++;
      title = base.slice(0, 100 - ending.length) + ending;
    }
    const stage = { ...source, id: crypto.randomUUID(), title: title.slice(0, 100), order: index, archiveStage: undefined };
    stages.splice(index, 0, stage);
    change(syncStages(draft, stages));
    setEditing({ id: stage.id, title: stage.title });
  }
  function move(id: string, index: number) {
    const stages = draft.stages.filter(stage => stage.id !== id);
    const stage = draft.stages.find(item => item.id === id);
    if (!stage) return;
    stages.splice(index, 0, stage);
    change(syncStages(draft, stages));
  }
  function save() {
    try {
      const errors = graphErrors(draft.graph);
      if (pendingLink) throw new Error('Завершите или отмените создание связи.');
      if (errors.length) throw new Error(errors.join(' '));
      transact(state => saveEditor(state, funnel.id, draft, expected.current));
      expected.current = editorFingerprint({ ...funnel, stages: draft.stages.map(stage => ({ ...stage, title: stage.title.trim() })), graph: draft.graph });
      setBaseline(draftContentFingerprint(draft));
      alertController.show({ message: 'Изменения сохранены.', type: 'success', duration: 5000, closable: true });
    } catch (cause) { alertController.show({ message: (cause as Error).message, type: 'error', duration: 5000, closable: true }); }
  }
  function editStage(stage: StageDefinition) { setEditing({ id: stage.id, title: stage.title }); if (mode === 'graph') onRequestStages?.(); }
  const leadCounts: Record<string, number> = {};
  for (const lead of Object.values(state.leads)) {
    if (lead.funnelId !== funnel.id || lead.archived) continue;
    let stageId = lead.stageId;
    const visited = new Set<string>();
    while (draft.redirects[stageId] && !visited.has(stageId)) { visited.add(stageId); stageId = draft.redirects[stageId]; }
    leadCounts[stageId] = (leadCounts[stageId] ?? 0) + 1;
  }
  const deletingLeadCount = deleting ? leadCounts[deleting] ?? 0 : 0;
  const toolbar = <div className="fe-toolbar" aria-label="Действия редактора">
    <Text className={dirty ? 'fe-save-status' : 'sr-only'} variant="c2" aria-live="polite">{dirty ? 'Не сохранено' : 'Сохранено'}</Text>
    {onSettings && <Button iconOnly={Pencil} className="fb-funnel-edit" size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label="Настройки воронки" title="Настройки воронки" onClick={onSettings} />}
    <Button size={Size.Sm} disabled={!dirty || pendingLink || !!editingError} onClick={save}>Сохранить</Button>
  </div>;
  return <div className="fe-editor" data-embedded={embedded || undefined} data-mode={mode}>
    {!embedded && <div className="fe-toolbar fe-standalone-header">
      <Button type={Type.Flat} size={Size.Sm} iconLeft={ArrowLeft} aria-label="Назад к воронкам" onClick={() => { if (dirty) { setLeaveHref(LAB_FUNNELS); setLeaving(true); } else router.push(LAB_FUNNELS); }}>Назад</Button>
      <Text as="h1" variant="h4" weight="bold">{funnel.title}</Text>
    </div>}
    {embedded ? toolbarHost && createPortal(toolbar, toolbarHost) : toolbar}
    {mode === 'stages' ? <FunnelStageBoard stages={draft.stages} leadCounts={leadCounts} editingId={editing?.id ?? null} onPreviewRename={(id, title) => setEditing({ id, title })} onFinishEditing={() => setEditing(null)}
      onRename={(id, title) => { change(syncStages(draft, draft.stages.map(stage => stage.id === id ? { ...stage, title } : stage))); setEditing(null); }}
      onAdd={add} onEdit={editStage} onMove={move}
      onColor={(id, color) => change(syncStages(draft, draft.stages.map(stage => stage.id === id ? { ...stage, color } : stage)))}
      onDelete={id => { setTarget(''); setDeleting(id); }} /> : mode === 'tunnels' ? <FunnelTunnels funnel={funnel} draft={draft} onChange={change} /> : <FunnelGraph draft={draft} onChange={change} onEditStage={editStage} onPendingChange={setPendingLink} />}
    {deleting && <Modal open size={Size.Md} title="Удалить этап?" onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-row">
      <Button size={Size.Sm} type={Type.Flat} onClick={() => setDeleting(null)}>Отмена</Button>
      <Button size={Size.Sm} color={Color.Danger} disabled={deletingLeadCount > 0 && !target} onClick={() => {
        const next = syncStages(draft, draft.stages.filter(stage => stage.id !== deleting));
        // Preserve archived lead references and field bindings even for an empty active stage.
        const destination = deletingLeadCount > 0 ? target : next.stages[0].id;
        change({ ...next, redirects: { ...next.redirects, [deleting]: destination } }); setDeleting(null);
      }}>Удалить</Button>
    </div>}>
      <div className="fe-stack"><Text>Этап «{draft.stages.find(stage => stage.id === deleting)?.title}» и его связи будут удалены.{deletingLeadCount > 0 ? ` Выберите этап для переноса лидов (${deletingLeadCount}) и настроек.` : ''}</Text>
      {deletingLeadCount > 0 && <Choice label="Перенести в этап" value={target} options={draft.stages.filter(stage => stage.id !== deleting).map(stage => ({ value: stage.id, label: stage.title }))} onChange={setTarget} />}</div>
    </Modal>}
    {leaving && <Modal open size={Size.Md} title="Выйти без сохранения?" onOpenChange={open => { if (!open) setLeaving(false); }} bottomSlot={<div className="fe-row"><Button type={Type.Flat} onClick={() => setLeaving(false)}>Остаться</Button><Button asChild color={Color.Danger}><Link href={leaveHref}>Выйти без сохранения</Link></Button></div>}><Text>Несохранённые изменения редактора будут потеряны.</Text></Modal>}
  </div>;
}
