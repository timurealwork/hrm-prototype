'use client';

import { showNotification } from '@/components/hrm/show-notification';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Pencil } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Button, Color, Modal, Size, Text, TextColor, TextVariant, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { editorDraft, editorEntryStageId, editorFingerprint, graphErrors, insertStageIntoTransition, saveEditor, stageTitleError, syncStages, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { FunnelConfig, StageDefinition } from '@/lib/hrm/model';
import { LAB_FUNNELS } from './navigation';
import { Choice } from './kit-field';
import { EditorSaveStatus } from './editor-save-status';
import { FunnelGraph } from './funnel-graph';
import { FunnelStageBoard } from './funnel-stage-board';
import { FunnelTunnels } from './funnel-tunnels';
import './funnel-editor.css';

const historyLimit = 10;
type DraftHistory = { past: EditorDraft[]; present: EditorDraft; future: EditorDraft[] };

function draftContentFingerprint(draft: EditorDraft) {
  return JSON.stringify({ ...draft, graph: { ...draft.graph, viewport: undefined } });
}

export function FunnelEditor({ id, embedded = false, toolbarHost, view = 'stages', onSettings }: { id: string; embedded?: boolean; toolbarHost?: HTMLElement | null; view?: 'stages' | 'graph' | 'tunnels'; onSettings?: () => void }) {
  const { state } = useHrm();
  const funnel = funnelCatalog(state).find(item => item.id === id);
  if (!funnel) return <div className="fe-stack">
    <Text as="p" role="alert" variant={TextVariant.B2} color={TextColor.Warning}>Воронка не найдена</Text>
    <Button asChild size={Size.Sm} type={Type.Flat} color={Color.Secondary}><Link href={LAB_FUNNELS}>К списку воронок</Link></Button>
  </div>;
  return <Editor key={id} funnel={funnel} embedded={embedded} toolbarHost={toolbarHost} mode={view} onSettings={onSettings} />;
}

function Editor({ funnel, embedded, toolbarHost, mode, onSettings }: { funnel: FunnelConfig; embedded: boolean; toolbarHost?: HTMLElement | null; mode: 'stages' | 'graph' | 'tunnels'; onSettings?: () => void }) {
  const router = useRouter();
  const { state, transact, getState } = useHrm();
  const [history, setHistory] = useState<DraftHistory>(() => ({ past: [], present: editorDraft(funnel), future: [] }));
  const baseDraft = history.present;
  const [baseline, setBaseline] = useState(() => draftContentFingerprint(baseDraft));
  const expected = useRef(editorFingerprint(funnel));
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const draft = editing ? { ...baseDraft, stages: baseDraft.stages.map(stage => stage.id === editing.id ? { ...stage, title: editing.title } : stage) } : baseDraft;
  const editingError = draft.stages.some(stage => stageTitleError(stage, draft.stages));
  const [deleting, setDeleting] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [pendingLink, setPendingLink] = useState(false);
  const dirty = draftContentFingerprint(draft) !== baseline;
  useEffect(() => {
    if (mode !== 'graph') setPendingLink(false);
    else setEditing(null);
  }, [mode]);
  function change(next: EditorDraft) {
    setHistory(current => {
      if (draftContentFingerprint(next) === draftContentFingerprint(current.present)) {
        const viewportChanged = JSON.stringify(next.graph.viewport) !== JSON.stringify(current.present.graph.viewport);
        return viewportChanged ? { ...current, present: next } : current;
      }
      if (mode !== 'graph') return { ...current, present: next };
      return { past: [...current.past, current.present].slice(-historyLimit), present: next, future: [] };
    });
  }
  function restoreHistory(direction: 'undo' | 'redo') {
    setHistory(current => {
      const snapshot = direction === 'undo' ? current.past.at(-1) : current.future[0];
      if (!snapshot) return current;
      const present = { ...snapshot, graph: { ...snapshot.graph, viewport: current.present.graph.viewport } };
      return direction === 'undo'
        ? { past: current.past.slice(0, -1), present, future: [current.present, ...current.future] }
        : { past: [...current.past, current.present], present, future: current.future.slice(1) };
    });
  }
  function createStage(index: number, source?: StageDefinition): StageDefinition {
    let title = source ? source.title.slice(0, 92) + ' (копия)' : 'Новый этап';
    let suffix = 2;
    const base = title;
    while (draft.stages.some(stage => stage.title.trim() === title)) {
      const ending = ' ' + suffix++;
      title = base.slice(0, 100 - ending.length) + ending;
    }
    return { ...source, id: crypto.randomUUID(), title: title.slice(0, 100), order: index, archiveStage: undefined, rejectionStage: undefined };
  }
  function add(index: number, source?: StageDefinition) {
    const stages = [...draft.stages];
    const stage = createStage(index, source);
    stages.splice(index, 0, stage);
    change(syncStages(draft, stages));
    return stage;
  }
  function insertStage(edgeId: string, position: { x: number; y: number }, shifted: ReadonlyMap<string, { x: number; y: number }>) {
    const stage = createStage(draft.stages.length);
    const next = insertStageIntoTransition(draft, edgeId, stage, crypto.randomUUID(), position, shifted);
    if (!next) return;
    const errors = graphErrors(next.graph);
    if (errors.length) { showNotification(errors.join(' '), 'error'); return; }
    change(next);
    return stage.id;
  }
  function editStage(stage: StageDefinition) { setEditing({ id: stage.id, title: stage.title }); }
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
      const saved = getState().funnels.find(item => item.id === funnel.id)!;
      const savedDraft = { ...draft, stages: saved.stages };
      expected.current = editorFingerprint(saved);
      setHistory({ past: [], present: savedDraft, future: [] });
      setEditing(null);
      setBaseline(draftContentFingerprint(savedDraft));
      showNotification('Изменения сохранены.', 'success');
    } catch (cause) { showNotification((cause as Error).message, 'error'); }
  }
  const leadCounts: Record<string, number> = {};
  const entryStageId = editorEntryStageId(draft);
  let archivedLeadCount = 0;
  for (const lead of Object.values(state.leads)) {
    if (lead.funnelId !== funnel.id) continue;
    if (lead.archived) {
      archivedLeadCount++;
      continue;
    }
    let stageId = lead.stageId;
    const visited = new Set<string>();
    while (draft.redirects[stageId] !== undefined && !visited.has(stageId)) { visited.add(stageId); stageId = draft.redirects[stageId]; }
    if (!stageId) stageId = entryStageId;
    leadCounts[stageId] = (leadCounts[stageId] ?? 0) + 1;
  }
  const archiveStage = draft.stages.find(stage => stage.archiveStage);
  const graphLeadCounts = archiveStage
    ? { ...leadCounts, [archiveStage.id]: (leadCounts[archiveStage.id] ?? 0) + archivedLeadCount }
    : leadCounts;
  function requestStageDeletion(id: string) {
    setTarget('');
    setDeleting(id);
  }
  function removeStage(id: string, destination?: string) {
    const next = syncStages(draft, draft.stages.filter(stage => stage.id !== id));
    change({ ...next, redirects: { ...next.redirects, [id]: destination ?? editorEntryStageId(next) } });
  }
  const deletingLeadCount = deleting ? leadCounts[deleting] ?? 0 : 0;
  const chooseDestination = draft.stages.length > 1 && deletingLeadCount > 0;
  const toolbar = <div className="fe-toolbar" aria-label="Действия редактора">
    <EditorSaveStatus dirty={dirty} />
    {onSettings && <Button iconOnly={Pencil} className="fb-funnel-edit" size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label="Настройки воронки" title="Настройки воронки" onClick={onSettings} />}
    <Button size={Size.Sm} disabled={!dirty || pendingLink || !!editingError} onClick={save}>Сохранить</Button>
  </div>;
  return <div className="fe-editor" data-embedded={embedded || undefined} data-mode={mode}>
    {!embedded && <div className="fe-toolbar fe-standalone-header">
      <Button type={Type.Flat} size={Size.Sm} iconLeft={ArrowLeft} aria-label="Назад к воронкам" onClick={() => router.push(LAB_FUNNELS)}>Назад</Button>
      <Text as="h1" variant="h4" weight="bold">{funnel.title}</Text>
    </div>}
    {embedded ? toolbarHost && createPortal(toolbar, toolbarHost) : toolbar}
    {mode === 'stages' ? <FunnelStageBoard stages={draft.stages} leadCounts={leadCounts} editingId={editing?.id ?? null} onPreviewRename={(id, title) => setEditing({ id, title })} onFinishEditing={() => setEditing(null)}
      onRename={(id, title) => { change(syncStages(draft, draft.stages.map(stage => stage.id === id ? { ...stage, title } : stage))); setEditing(null); }}
      onAdd={(index, source) => editStage(add(index, source))} onEdit={editStage} onMove={move}
      onColor={(id, color) => change(syncStages(draft, draft.stages.map(stage => stage.id === id ? { ...stage, color } : stage)))}
      onDelete={requestStageDeletion} /> : mode === 'tunnels' ? <FunnelTunnels funnel={funnel} draft={draft} onChange={change} /> : <FunnelGraph
        draft={draft} leadCounts={graphLeadCounts} onChange={change} onAddStage={() => add(draft.stages.length).id} onInsertStage={insertStage}
        onDeleteStage={requestStageDeletion} onDeleteStageImmediately={removeStage} onPendingChange={setPendingLink}
        shortcutsBlocked={pendingLink || !!deleting} historyActions={{
          canUndo: history.past.length > 0, canRedo: history.future.length > 0,
          onUndo: () => restoreHistory('undo'), onRedo: () => restoreHistory('redo'),
        }} />}
    {deleting && <Modal open size={Size.Sm} title="Удалить этап?" onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-modal-footer">
      <Button size={Size.Sm} type={Type.Flat} onClick={() => setDeleting(null)}>Отмена</Button>
      <Button size={Size.Sm} color={Color.Danger} disabled={chooseDestination && !target} onClick={() => {
        // Preserve archived lead references and field bindings even for an empty active stage.
        const destination = chooseDestination ? target : draft.stages.find(stage => stage.id !== deleting)?.id ?? '';
        removeStage(deleting, destination);
        setDeleting(null);
      }}>Удалить</Button>
    </div>}>
      <div className="fe-stack"><Text>Этап «{draft.stages.find(stage => stage.id === deleting)?.title}» и его связи будут удалены.{chooseDestination ? ` Выберите этап для переноса лидов (${deletingLeadCount}) и настроек.` : ''}</Text>
      {draft.stages.length === 1 && <Text>Лиды и настройки полей сохранятся в воронке и будут привязаны к первому добавленному этапу.</Text>}
      {chooseDestination && <Choice label="Перенести в этап" value={target} options={draft.stages.filter(stage => stage.id !== deleting).map(stage => ({ value: stage.id, label: stage.title }))} onChange={setTarget} />}</div>
    </Modal>}
  </div>;
}
