'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, ButtonDrop, Chips, Color, Input, Modal, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { editorDraft, editorFingerprint, graphErrors, graphWarnings, saveEditor, stageColors, syncStages, type EditorDraft } from '@/lib/hrm/funnel-editor';
import type { FunnelConfig, StageDefinition } from '@/lib/hrm/model';
import { LAB_FUNNELS } from './navigation';
import { Choice } from './kit-field';
import { FunnelGraph } from './funnel-graph';
import './funnel-editor.css';

export function FunnelEditor({ id, embedded = false, onDirtyChange }: { id: string; embedded?: boolean; onDirtyChange?: (dirty: boolean) => void }) {
  const { state } = useHrm();
  const funnel = funnelCatalog(state).find(item => item.id === id);
  if (!funnel) return <Alert title="Воронка не найдена" type={Color.Warning} />;
  return <Editor key={id} funnel={funnel} embedded={embedded} onDirtyChange={onDirtyChange} />;
}

function Editor({ funnel, embedded, onDirtyChange }: { funnel: FunnelConfig; embedded: boolean; onDirtyChange?: (dirty: boolean) => void }) {
  const router = useRouter();
  const { transact } = useHrm();
  const [history, setHistory] = useState<{ past: EditorDraft[]; present: EditorDraft; future: EditorDraft[] }>(() => ({ past: [], present: editorDraft(funnel), future: [] }));
  const draft = history.present;
  const [baseline, setBaseline] = useState(() => JSON.stringify(draft));
  const expected = useRef(editorFingerprint(funnel));
  const [mode, setMode] = useState<'stages' | 'graph'>('stages');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<StageDefinition | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [leaveHref, setLeaveHref] = useState(LAB_FUNNELS);
  const [pendingLink, setPendingLink] = useState(false);
  const dragId = useRef<string | null>(null);
  const dirty = JSON.stringify(draft) !== baseline;
  useEffect(() => { onDirtyChange?.(dirty || pendingLink); }, [dirty, pendingLink, onDirtyChange]);
  useEffect(() => {
    function unload(event: BeforeUnloadEvent) { if (dirty) event.preventDefault(); }
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [dirty]);
  function change(next: EditorDraft) {
    if (JSON.stringify(next) === JSON.stringify(draft)) return;
    setHistory(current => ({ past: [...current.past, current.present].slice(-100), present: next, future: [] }));
    setMessage(''); setError('');
  }
  function undo() {
    setHistory(current => current.past.length ? { past: current.past.slice(0, -1), present: current.past.at(-1)!, future: [current.present, ...current.future] } : current);
  }
  function redo() {
    setHistory(current => current.future.length ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) } : current);
  }
  function add(index: number, source?: StageDefinition) {
    const stages = [...draft.stages];
    let title = source ? source.title + ' (копия)' : 'Новый этап';
    let suffix = 2;
    const base = title;
    while (stages.some(stage => stage.title === title)) title = base + ' ' + suffix++;
    const stage = { ...source, id: crypto.randomUUID(), title: title.slice(0, 100), order: index };
    stages.splice(index, 0, stage);
    change(syncStages(draft, stages));
    setEditing(stage);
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
      setBaseline(JSON.stringify(draft));
      setError(''); setMessage('Изменения сохранены.');
    } catch (cause) { setError((cause as Error).message); }
  }
  const warnings = graphWarnings(draft);
  return <div className="fe-editor">
    <div className="fe-toolbar">
      {!embedded && <><Button type={Type.Ghost} size={Size.Sm} iconLeft={ArrowLeft} aria-label="Назад к воронкам" onClick={() => { if (dirty) { setLeaveHref(LAB_FUNNELS); setLeaving(true); } else router.push(LAB_FUNNELS); }}>Назад</Button><Text as="h1" variant="h4" weight="bold">{funnel.title}</Text></>}
      <Text>{dirty ? 'Есть несохранённые изменения' : 'Сохранено'}</Text>
      <Button size={Size.Sm} type={Type.Ghost} disabled={!history.past.length} onClick={undo}>Отменить</Button>
      <Button size={Size.Sm} type={Type.Ghost} disabled={!history.future.length} onClick={redo}>Повторить</Button>
      <Button size={Size.Sm} disabled={!dirty || pendingLink} onClick={save}>Сохранить</Button>
    </div>
    <div className="fe-toolbar" role="tablist" aria-label="Режим редактора">
      <Button role="tab" aria-selected={mode === 'stages'} type={mode === 'stages' ? Type.Fill : Type.Ghost} size={Size.Sm} onClick={() => { setMode('stages'); setPendingLink(false); }}>Этапы</Button>
      <Button role="tab" aria-selected={mode === 'graph'} type={mode === 'graph' ? Type.Fill : Type.Ghost} size={Size.Sm} onClick={() => setMode('graph')}>Переходы</Button>
      {mode === 'stages' && <Button size={Size.Sm} type={Type.Flat} onClick={() => add(draft.stages.length)}>Добавить этап</Button>}
    </div>
    {error && <Alert title={error} type={Color.Danger} className="lab-inline-alert" role="alert" />}
    {message && <Alert title={message} className="lab-inline-alert" role="status" />}
    {mode === 'stages' ? <div className="fe-kanban" role="tabpanel" aria-label="Этапы">
      {!draft.stages.length && <Text>Добавьте первый этап воронки.</Text>}
      {draft.stages.map((stage, index) => <div className="fe-stage-pair" key={stage.id}>
        <article className="fe-stage" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (dragId.current) move(dragId.current, index); dragId.current = null; }}>
          <div className="fe-stage-heading" data-color={stage.color ?? 'generic'}>
            <Button type={Type.Ghost} size={Size.Xs} draggable onDragStart={() => { dragId.current = stage.id; }} onDragEnd={() => { dragId.current = null; }} aria-label={`Перетащить этап ${stage.title}`}>⠿</Button>
            <Text weight="bold" onDoubleClick={() => setEditing(stage)}>{stage.title}</Text>
            <ButtonDrop iconOnly size={Size.Xs} type={Type.Ghost} color={Color.Secondary} items={[
              { value: 'rename', label: 'Переименовать и выбрать цвет', onClick: () => setEditing(stage) },
              { value: 'copy', label: 'Дублировать', onClick: () => add(index + 1, stage) },
              { value: 'left', label: 'Переместить влево', disabled: index === 0, onClick: () => move(stage.id, index - 1) },
              { value: 'right', label: 'Переместить вправо', disabled: index === draft.stages.length - 1, onClick: () => move(stage.id, index + 1) },
              { value: 'delete', label: 'Удалить этап', disabled: draft.stages.length === 1, onClick: () => { setTarget(''); setDeleting(stage.id); } },
            ]} />
          </div>
          <div className="fe-stage-body">
            <div className="fe-row">{index === 0 && <Chips asChild size={Size.Sm}><span>Старт</span></Chips>}{index === draft.stages.length - 1 && <Chips asChild size={Size.Sm}><span>Финал</span></Chips>}</div>
            <Text>Этап {index + 1}</Text>
          </div>
        </article>
        {index < draft.stages.length - 1 && <Button type={Type.Ghost} size={Size.Xs} aria-label={`Добавить этап после ${stage.title}`} onClick={() => add(index + 1)}>+</Button>}
      </div>)}
    </div> : <FunnelGraph draft={draft} onChange={change} onEditStage={setEditing} onPendingChange={setPendingLink} />}
    {mode === 'graph' && warnings.length > 0 && <Alert className="lab-inline-alert" type={Color.Warning} title="Граф требует внимания" description={warnings.join(' · ')} />}
    {editing && <StageDialog key={editing.id} stage={editing} stages={draft.stages} onClose={() => setEditing(null)} onSave={stage => { change(syncStages(draft, draft.stages.map(item => item.id === stage.id ? stage : item))); setEditing(null); }} />}
    {deleting && <Modal open size={Size.Md} title="Удалить этап?" onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="fe-row">
      <Button size={Size.Sm} type={Type.Ghost} onClick={() => setDeleting(null)}>Отмена</Button>
      <Button size={Size.Sm} color={Color.Danger} disabled={!target} onClick={() => {
        const next = syncStages(draft, draft.stages.filter(stage => stage.id !== deleting));
        change({ ...next, redirects: { ...next.redirects, [deleting]: target } }); setDeleting(null);
      }}>Удалить</Button>
    </div>}>
      <div className="fe-stack"><Text>Этап «{draft.stages.find(stage => stage.id === deleting)?.title}» и его связи будут удалены. Выберите этап для переноса связанных лидов и настроек.</Text>
      <Choice label="Перенести в этап" value={target} options={draft.stages.filter(stage => stage.id !== deleting).map(stage => ({ value: stage.id, label: stage.title }))} onChange={setTarget} /></div>
    </Modal>}
    {leaving && <Modal open size={Size.Md} title="Выйти без сохранения?" onOpenChange={open => { if (!open) setLeaving(false); }} bottomSlot={<div className="fe-row"><Button type={Type.Ghost} onClick={() => setLeaving(false)}>Остаться</Button><Button asChild color={Color.Danger}><Link href={leaveHref}>Выйти без сохранения</Link></Button></div>}><Text>Несохранённые изменения редактора будут потеряны.</Text></Modal>}
  </div>;
}
function StageDialog({ stage, stages, onClose, onSave }: { stage: StageDefinition; stages: StageDefinition[]; onClose: () => void; onSave: (stage: StageDefinition) => void }) {
  const [title, setTitle] = useState(stage.title);
  const [color, setColor] = useState(stage.color ?? 'generic');
  const error = !title.trim() ? 'Введите название.' : stages.some(item => item.id !== stage.id && item.title.trim() === title.trim()) ? 'Название уже используется.' : '';
  return <Modal open size={Size.Md} title="Настройка этапа" onOpenChange={open => { if (!open) onClose(); }} bottomSlot={<div className="fe-row"><Button type={Type.Ghost} size={Size.Sm} onClick={onClose}>Отмена</Button><Button size={Size.Sm} htmlType="submit" form="stage-settings" disabled={!!error}>Применить</Button></div>}>
    <form className="fe-stack" id="stage-settings" onSubmit={event => { event.preventDefault(); if (!error) onSave({ ...stage, title: title.trim(), color }); }}>
      <Input autoFocus label="Название этапа" value={title} maxLength={100} error={!!error} hintError={error || undefined} onChange={event => setTitle(event.target.value)} />
      <Choice label="Цвет этапа" options={stageColors} value={color} onChange={setColor} />
    </form>
  </Modal>;
}
