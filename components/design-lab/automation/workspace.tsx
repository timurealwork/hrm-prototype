'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Button,
  ButtonDrop,
  ListItem,
  IconButton,
  Color,
  Input,
  Modal,
  Size,
  Text,
  TextArea,
  Type,
} from '@games-alabuga/ui-kit-dev-redesign';
import {
  ArrowLeft,
  Search,
  PanelLeft,
  FlaskConical,
  History,
  GitBranch,
  Zap,
  CheckCircle2,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { projectLead } from '@/lib/hrm/selectors';
import { type FunnelConfig } from '@/lib/hrm/model';
import {
  blockCatalog,
  nodeLibrary,
  createAutomation,
  createNode,
  entryNodes,
  fields,
  ports,
  inputPorts,
  type Automation,
  type AutomationEdge,
  type BlockKind,
  type ProcessField,
  type SimulationEvent,
  type TestLead,
  type Value,
} from '@/lib/automation/model';
import { editorDraft } from '@/lib/automation/editor-draft';
import { createPreset } from '@/lib/automation/standard-node';
import { reconcilePortBranches } from '@/lib/automation/ports';
import { demoLeads } from '@/lib/automation/demo';
import { connectionIssue, validateAutomation } from '@/lib/automation/validate';
import { saveAutomation, publishAutomation } from '@/lib/automation/storage';
import { processFields as registeredFields } from '@/lib/hrm/custom-fields';
import { unpackRun, runStatuses } from '@/lib/automation/live';
import {
  resumePending,
  startSimulation,
  stepSimulation,
  stopSimulation,
  updateSimulationField,
  updateSimulationStage,
  type Simulation,
} from '@/lib/automation/runtime';
import { EditorChoice, EditorInput } from './editor-field';
import { AutomationCanvas, blockIcons, type Selected } from './canvas';
import { NodeProperties } from './properties';
import { SimulationPanel } from './simulation-panel';
import { EditorPanel } from './editor-panel';
import { automationEditorHref } from '../navigation';
import { filterLibraryCategories } from '@/lib/automation/library-search';
import {
  applyDeleteIntent,
  deleteIntentFromSelection,
  describeDeleteIntent,
  formatLiveRunHeading,
  resolveFocusNodeId,
  resolveSceneMetadata,
  type DeleteIntent,
} from '@/lib/automation/workspace-ui';
import { describeFieldValue } from '@/lib/automation/field-wait';
import './styles.css';
// Panel actions use the kit button size.

function testValue(value: unknown): Value {
  return value == null ? null : structuredClone(value);
}

type WorkspaceOptions = { active?: boolean; onDirtyChange?: (dirty: boolean) => void; toolbarHost?: HTMLElement | null };
function contentSnapshot(process: Automation) { return JSON.stringify({ ...process, viewport: undefined }); }

export function AutomationWorkspace({ funnelId, processId, active = true, onDirtyChange, toolbarHost }: { funnelId: string; processId?: string } & WorkspaceOptions) {
  const { state } = useHrm();

  const funnel = funnelCatalog(state).find((item) => item.id === funnelId);
  if (funnel && processId && !funnel.automations?.some(item => item.id === processId)) {
    return <Alert title="Автоматизация не найдена" type={Color.Warning} />;
  }
  return funnel ? (
    <Workspace key={`${funnelId}:${processId ?? ''}`} funnel={funnel} processId={processId} active={active} onDirtyChange={onDirtyChange} toolbarHost={toolbarHost} />
  ) : (
    <Alert title="Воронка не найдена" type={Color.Warning} />
  );
}
function Workspace({ funnel, processId, active, onDirtyChange, toolbarHost }: { funnel: FunnelConfig; processId?: string } & WorkspaceOptions) {
  const { state, transact } = useHrm();
  const router = useRouter();
  const [showProcesses, setShowProcesses] = useState(false);
  const [pendingProcessId, setPendingProcessId] = useState<string | null>(null);
  const initialProcess = funnel.automations?.find(item => item.id === processId)
    ?? funnel.automations?.find(item => entryNodes(item).some(node => node.kind === 'lead-created' || node.kind === 'start' || node.config.event === 'lead-created'))
    ?? funnel.automations?.[0];
  const [history, setHistory] = useState<{ past: Automation[]; present: Automation; future: Automation[] }>(
    () => ({ past: [], present: editorDraft(initialProcess ?? { ...createAutomation(), name: funnel.title }), future: [] }),
  );
  const process = history.present;
  const pristine = useRef(JSON.stringify(process));
  const [baseline, setBaseline] = useState(() =>
    initialProcess ? JSON.stringify(editorDraft(initialProcess)) : '',
  );
  const expected = useRef<string | null>(
    initialProcess ? JSON.stringify(initialProcess) : null,
  );
  const [selected, setSelected] = useState<Selected>(null);
  const [showIssues, setShowIssues] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [showSimulation, setShowSimulation] = useState(false);
  const [run, setRun] = useState<Simulation | null>(null);
  const [liveRunId, setLiveRunId] = useState('');
  const liveRecord = state.runs?.[liveRunId];
  const liveRun = liveRecord ? unpackRun(liveRecord) : null;
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<DeleteIntent | null>(null);
  const [showRuns, setShowRuns] = useState(false);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryVisible, setLibraryVisible] = useState(true);
  const [libraryCategory, setLibraryCategory] = useState<string | null>(null);
  const dirty = !baseline || contentSnapshot(process) !== contentSnapshot(JSON.parse(baseline));
  const modified = dirty && (expected.current !== null || contentSnapshot(process) !== contentSnapshot(JSON.parse(pristine.current)));
  useEffect(() => { onDirtyChange?.(modified || pending); }, [modified, pending, onDirtyChange]);
  useEffect(() => { if (!active) setPlaying(false); }, [active]);
  const locked = !!liveRun || !!run && ['running', 'waiting'].includes(run.status);
  const displayedProcess = liveRun?.process ?? process;
  const currentFunnel = useMemo(
    () => funnelCatalog(state).find((item) => item.id === funnel.id)!,
    [state, funnel.id],
  );
  const draftStages = process.example?.stages ?? currentFunnel.stages;
  const draftFields = useMemo(() => {
    if (process.example) return process.example.fields;
    return registeredFields(state, funnel.id);
  }, [process.example, state, funnel.id]);
  const currentFields = useMemo(() => registeredFields(state, funnel.id), [state, funnel.id]);
  const sceneMeta = useMemo(
    () =>
      resolveSceneMetadata({
        liveContext: liveRun?.context,
        example: displayedProcess.example
          ? { fields: displayedProcess.example.fields, stages: displayedProcess.example.stages }
          : null,
        currentFields,
        currentStages: currentFunnel.stages,
      }),
    [liveRun?.context, displayedProcess.example, currentFields, currentFunnel.stages],
  );
  const stages = sceneMeta.stages;
  const processFields = sceneMeta.fields;
  const issues = useMemo(
    () =>
      validateAutomation(
        process,
        draftStages.map((stage) => stage.id),
        draftFields,
      ),
    [process, draftStages, draftFields],
  );
  const sceneIssues = useMemo(
    () =>
      liveRun
        ? validateAutomation(
            displayedProcess,
            stages.map((stage) => stage.id),
            processFields,
          )
        : issues,
    [liveRun, displayedProcess, stages, processFields, issues],
  );
  const editingNode = !locked
    ? process.nodes.find((node) => selected?.kind === 'node' && node.id === selected.id)
    : undefined;
  const editingEdge = !locked
    ? process.edges.find((edge) => selected?.kind === 'edge' && edge.id === selected.id)
    : undefined;
  const liveFields = process.nodes.some((node) => node.kind === 'wait' && node.config.waitMode === 'condition' || node.kind === 'wait-field' || node.kind === 'lead' && (node.config.activation || node.config.onNoMatch === 'wait') || node.kind === 'automation' && node.config.triggerMode);
  const libraryView = useMemo(
    () => filterLibraryCategories(nodeLibrary, librarySearch, libraryCategory),
    [librarySearch, libraryCategory],
  );
  const liveLead = liveRecord ? state.leads[liveRecord.leadId] : undefined;
  const stageTitle = (id: string) => stages.find((stage) => stage.id === id)?.title ?? id;
  const leads = useMemo((): TestLead[] => {
    if (process.example) {
      return [{
        id: 'hiring-candidate',
        name: 'Тестовый кандидат',
        fields: {},
        stageId: process.example.startStageId,
        tasks: [],
        notifications: [],
      }];
    }
    return [
      ...demoLeads(currentFunnel.startStageId || stages[0]?.id || ''),
      ...Object.values(state.leads)
        .filter((lead) => lead.funnelId === funnel.id)
        .map((lead) => {
          const projected = projectLead(state, lead);
          return {
            id: `lead-${lead.id}`,
            name: `${projected.name || 'Лид'} · ${lead.id}`,
            stageId: lead.stageId,
            tasks: [],
            notifications: [],
            fields: Object.fromEntries(
              processFields
                .filter((field) => field.value !== 'stage')
                .map((field) => [
                  field.value,
                  testValue((projected as unknown as Record<string, unknown>)[field.value]),
                ]),
            ),
          } as TestLead;
        }),
    ];
  }, [process.example, currentFunnel.startStageId, stages, state, funnel.id, processFields]);
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (modified) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [modified]);
  useEffect(() => {
    if (!playing || run?.status !== 'running') return;
    const timeout = setTimeout(() => setRun((current) => (current ? stepSimulation(current) : null)), 600);
    return () => clearTimeout(timeout);
  }, [playing, run]);
  function change(next: Automation) {
    if (locked || JSON.stringify(next) === JSON.stringify(process)) return;
    if (contentSnapshot(next) === contentSnapshot(process)) { setHistory(current => ({ ...current, present: next })); return; }
    setHistory((current) => ({
      past: [...current.past, current.present].slice(-100),
      present: next,
      future: [],
    }));
    if (JSON.stringify([next.nodes, next.edges]) !== JSON.stringify([process.nodes, process.edges]))
      setRun(null);
    setMessage('');
    setError('');
  }
  function focusNode(id: string) {
    const focusId = resolveFocusNodeId(displayedProcess, id);
    if (!focusId) return;
    setSelected({ kind: 'node', id: focusId });
    setFocus({ id: focusId, nonce: Date.now() });
  }
  function requestDelete(intent: DeleteIntent) {
    if (locked) return;
    if (!intent.nodeIds.length && !intent.edgeIds.length) return;
    setPendingDelete(intent);
  }
  function requestDeleteSelection() {
    const intent = deleteIntentFromSelection(process, selected);
    if (intent) requestDelete(intent);
  }
  function confirmDelete() {
    if (!pendingDelete || locked) return;
    change(applyDeleteIntent(process, pendingDelete));
    setPendingDelete(null);
    setSelected(null);
  }
  function clearLibrarySearch() {
    setLibrarySearch('');
  }
  function add(kind: BlockKind, position = { x: Math.max(60, ...process.nodes.map(node => node.position.x)) + 360, y: 120 }) {
    if (locked) return;
    const node = createPreset(kind, position, process);
    if (kind === 'parallel-split') node.outputs = [{ id: crypto.randomUUID(), title: 'Ветка 1' }, { id: crypto.randomUUID(), title: 'Ветка 2' }];
    if (kind === 'parallel-join') node.inputs = [{ id: 'input', title: 'Вход 1' }, { id: crypto.randomUUID(), title: 'Вход 2' }];
    change({ ...process, ...(!entryNodes(process).length && node.kind === 'lead' ? { entryNodeId: node.id } : {}), nodes: [...process.nodes, node] });
    setSelected({ kind: 'node', id: node.id });
    setFocus({ id: node.id, nonce: Date.now() });
  }
  function save() {
    try {
      const normalized = { ...process, name: process.name.trim() };
      transact((next) => saveAutomation(next, funnel.id, normalized, expected.current));
      expected.current = JSON.stringify(normalized);
      setBaseline(expected.current);
      pristine.current = expected.current;
      setHistory((current) => ({ ...current, present: normalized }));
      setError('');
      setMessage(
        issues.length ? 'Черновик сохранён. Перед симуляцией исправьте ошибки схемы.' : 'Процесс сохранён.',
      );
    } catch (cause) {
      setError((cause as Error).message);
    }
  }
  function publish() {
    setShowIssues(true);
    try {
      let published: Automation | undefined;
      transact(next => { published = publishAutomation(next, funnel.id, process, expected.current); });
      expected.current = JSON.stringify(published!); setBaseline(expected.current); pristine.current = expected.current;
      setHistory(current => ({ ...current, present: published! })); setError(''); setMessage('Опубликовано. Новые события запускают эту версию процесса.');
    } catch (cause) { setError((cause as Error).message); }
  }
  function openProcess(id: string) {
    try {
      if (id === 'new') {
        const next = editorDraft(createAutomation());
        transact(state => saveAutomation(state, funnel.id, next, null));
        id = next.id;
      }
      setPendingProcessId(null); setShowProcesses(false);
      router.push(automationEditorHref(funnel.id, id));
    } catch (cause) { setError((cause as Error).message); }
  }
  function copy() {
    if (!editingNode) return;
    const node = {
      ...structuredClone(editingNode),
      id: crypto.randomUUID(),
      title: editingNode.title + ' (копия)',
      position: { x: editingNode.position.x + 60, y: editingNode.position.y + 60 },
    };
    change({ ...process, nodes: [...process.nodes, node] });
    setSelected({ kind: 'node', id: node.id });
  }
  const deleteCopy = pendingDelete ? describeDeleteIntent(process, pendingDelete) : null;
  function start(lead: TestLead, event: SimulationEvent) {
    setShowIssues(true);
    setError('');
    if (issues.length) {
      setError('Исправьте ошибки схемы перед запуском.');
      if (issues[0].nodeId) focusNode(issues[0].nodeId);
      return;
    }
    try {
      setLiveRunId('');
      setRun(
        startSimulation(
          process,
          lead,
          event,
          stages.map((stage) => stage.id),
          {
            stages,
            fields: processFields,
            required: process.example ? [] : currentFunnel.bindings.flatMap((binding) => {
              const field = state.definitions[binding.fieldId];
              return binding.enabled && binding.required && field
                ? [{ field: field.key, fromStageId: binding.fromStageId }]
                : [];
            }),
          },
        ),
      );
      setPlaying(liveFields);
      setSelected(null);
    } catch (cause) {
      setError((cause as Error).message);
    }
  }
  /** Hides the test panel and stops/pauses an active simulation without changing domain stop semantics. */
  function closeSimulation() {
    setShowSimulation(false);
    setPlaying(false);
    setRun((current) =>
      current && ['running', 'waiting'].includes(current.status) ? stopSimulation(current) : current,
    );
  }
  function openSimulation() {
    setLiveRunId('');
    setShowSimulation(true);
  }
  function exitLiveRun() {
    setLiveRunId('');
  }
  function openLiveRun(id: string) {
    closeSimulation();
    setLiveRunId(id);
    setShowRuns(false);
  }
  const toolbar = <div className="bp-header-save" aria-label="Действия автоматизации">
          <Text className="bp-save-status" variant="c2"><CheckCircle2 size={16} aria-hidden="true" />{dirty ? 'Есть изменения' : 'Сохранено'}</Text>
          <IconButton
            size={Size.Sm}
            type={Type.Flat}
            color={Color.Secondary}
            icon={FlaskConical}
            aria-label={showSimulation ? 'Закрыть тестовый запуск' : 'Открыть тестовый запуск'}
            title={showSimulation ? 'Закрыть тестовый запуск' : 'Открыть тестовый запуск'}
            aria-pressed={showSimulation && !liveRun}
            disabled={!!liveRun}
            onClick={() => (showSimulation ? closeSimulation() : openSimulation())}
          />
          <IconButton size={Size.Sm} type={Type.Flat} color={Color.Secondary} icon={History} aria-label="Журнал запусков" title="Журнал запусков" onClick={() => setShowRuns(true)} />
          <ButtonDrop iconOnly size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label="Инструменты процесса" items={[
            { value: 'processes', label: 'Процессы и название', disabled: locked, onClick: () => setShowProcesses(true) },
            {
              value: 'validate',
              label: liveRun ? 'Проверить черновик (журнал)' : 'Проверить схему',
              disabled: !!liveRun,
              onClick: () => {
                setShowIssues(true);
                if (!issues.length) setMessage('Ошибок настройки не найдено.');
              },
            },
            { value: 'json', label: 'Структура процесса', onClick: () => setShowJson(true) },
          ]} />
          {dirty && <Button size={Size.Sm} type={Type.Flat} disabled={pending || locked} onClick={save}>Сохранить</Button>}
          <Button size={Size.Sm} type={Type.Fill} disabled={pending || locked} onClick={publish}>Опубликовать</Button>
        </div>;
  return (
    <div className="bp-workspace">
      {toolbarHost === undefined ? <header className="bp-header">{toolbar}</header> : active && toolbarHost && createPortal(toolbar, toolbarHost)}
      {error && <Alert className="lab-inline-alert" role="alert" type={Color.Danger} title={error} />}
      {message && <Alert className="lab-inline-alert" role="status" title={message} />}
      <div className="bp-editor-layout">
        <div className="bp-floating-tools" aria-label="Инструменты конструктора">
          <div className="bp-history-tools bp-canvas-tools">
            <IconButton
              size={Size.Sm}
              type={Type.Flat}
              color={Color.Secondary}
              icon={PanelLeft}
              aria-label={libraryVisible ? 'Закрыть библиотеку блоков' : 'Открыть библиотеку блоков'}
              title={libraryVisible ? 'Закрыть библиотеку блоков' : 'Открыть библиотеку блоков'}
              aria-pressed={libraryVisible}
              onClick={() => { setLibraryVisible((value) => !value); setSelected(null); }}
            />
            <IconButton size={Size.Sm} type={Type.Flat} color={Color.Secondary} icon={Undo2} aria-label="Отменить изменение" title="Отменить изменение" disabled={!history.past.length || locked} onClick={() => { setHistory(current => ({ past: current.past.slice(0, -1), present: current.past.at(-1)!, future: [current.present, ...current.future] })); setRun(null); }} />
            <IconButton size={Size.Sm} type={Type.Flat} color={Color.Secondary} icon={Redo2} aria-label="Повторить изменение" title="Повторить изменение" disabled={!history.future.length || locked} onClick={() => { setHistory(current => ({ past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) })); setRun(null); }} />
          </div>
        </div>
        {libraryVisible && <EditorPanel side="left" title="Библиотека блоков" onClose={() => setLibraryVisible(false)}>
          <div className="bp-stack bp-library">
            <EditorInput
              iconLeft={Search}
              label="Поиск"
              placeholder="Название блока"
              value={librarySearch}
              clearable
              onClear={clearLibrarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
            />
            {libraryCategory && (
              <Button
                type={Type.Flat}
                size={Size.Sm}
                iconLeft={ArrowLeft}
                onClick={() => {
                  setLibraryCategory(null);
                  clearLibrarySearch();
                }}
              >
                Все разделы
              </Button>
            )}
            {libraryView.mode === 'browse' && (
              <>
                {libraryView.primaryKinds.map((kind) => (
                  <div
                    key={kind}
                    className="bp-library-item"
                    title={blockCatalog[kind].description}
                    draggable={!locked}
                    onDragStart={(event) => {
                      if (locked) {
                        event.preventDefault();
                        return;
                      }
                      event.dataTransfer.setData('application/hrm-block', kind);
                      event.dataTransfer.effectAllowed = 'copy';
                    }}
                  >
                    <ListItem
                      size={Size.Sm}
                      iconLeft={blockIcons[kind]}
                      disabled={locked}
                      onClick={() => add(kind)}
                    >
                      {blockCatalog[kind].title}
                    </ListItem>
                  </div>
                ))}
                {libraryView.categories.map((category) => (
                  <ListItem
                    key={category.title}
                    size={Size.Sm}
                    iconLeft={category.title === 'Триггеры' ? Zap : GitBranch}
                    onClick={() => setLibraryCategory(category.title)}
                  >
                    {category.title}
                  </ListItem>
                ))}
              </>
            )}
            {libraryView.mode === 'list' &&
              libraryView.categories.map((category) => (
                  <div className="bp-stack" key={category.title}>
                    {category.title !== 'Блок процесса' && <Text variant="c2">{category.title}</Text>}
                    {category.kinds.map((kind) => (
                      <div
                        key={kind}
                        className="bp-library-item"
                        title={blockCatalog[kind].description}
                        draggable={!locked}
                        onDragStart={(event) => {
                          if (locked) {
                            event.preventDefault();
                            return;
                          }
                          event.dataTransfer.setData('application/hrm-block', kind);
                          event.dataTransfer.effectAllowed = 'copy';
                        }}
                      >
                        <ListItem
                          size={Size.Sm}
                          iconLeft={blockIcons[kind]}
                          disabled={locked}
                          onClick={() => add(kind)}
                        >
                          {blockCatalog[kind].title}
                        </ListItem>
                      </div>
                    ))}
                  </div>
                ))}
            {libraryView.mode === 'list' && libraryView.categories.length === 0 && (
              <div className="bp-library-empty">
                <Text variant="c2">Блоки не найдены. Измените или сбросьте поисковый запрос.</Text>
                <Button size={Size.Sm} type={Type.Flat} onClick={clearLibrarySearch}>
                  Сбросить поиск
                </Button>
              </div>
            )}
          </div>
        </EditorPanel>}
        <AutomationCanvas
          process={displayedProcess}
          onChange={change}
          selected={selected}
          onSelect={(next) => {
            setSelected(next);
            if (next?.kind === 'node') setFocus({ id: next.id, nonce: Date.now() });
            else setFocus(null);
          }}
          issues={showIssues ? sceneIssues : []}
          run={liveRun ?? run}
          locked={locked}
          focus={focus}
          fitRequest={fitRequest}
          onError={setError}
          onConnecting={setPending}
          onAdd={add}
          onRequestDelete={requestDelete}
          panels={{
            left: libraryVisible,
            right: !!(editingNode || editingEdge),
          }}
          stages={stages}
          fields={processFields}
        />
        {(editingNode || editingEdge) && (
          <EditorPanel side="right" title={editingEdge ? 'Настройка связи' : 'Настройка ноды'} onClose={() => setSelected(null)} actions={editingNode ? <ButtonDrop iconOnly size={Size.Sm} type={Type.Flat} color={Color.Secondary} aria-label="Действия с нодой" items={[
                { value: 'copy', label: 'Копировать ноду', onClick: copy },
                { value: 'delete', label: 'Удалить ноду', onClick: requestDeleteSelection },
              ]} /> : undefined}>
            {editingNode && showIssues && issues.some((issue) => issue.nodeId === editingNode.id) && (
              <Alert
                className="lab-inline-alert"
                type={Color.Danger}
                title="Проверьте параметры блока"
                description={issues
                  .filter((issue) => issue.nodeId === editingNode.id)
                  .map((issue) => issue.message)
                  .join(' ')}
              />
            )}
            {editingNode && (
              <>
                <NodeProperties
                  key={editingNode.id}
                  funnelId={funnel.id}
                  node={editingNode}
                  process={process}
                  stages={draftStages}
                  processFields={draftFields}
                  onEntry={() => change({ ...process, entryNodeId: editingNode.id, nodes: process.nodes.map(item => item.id === editingNode.id ? { ...item, inputs: [] } : item.id === entryNodes(process)[0]?.id && item.kind === 'lead' ? { ...item, inputs: undefined } : item) })}
                  onChange={(node) => {
                    const updated = reconcilePortBranches(node, process.edges);
                    change({
                      ...process,
                      nodes: process.nodes.map((item) => (item.id === node.id ? updated.node : item)),
                      edges: updated.edges,
                    });
                  }}
                  onCopy={copy}
                  onDelete={requestDeleteSelection}
                  onPortsChange={(node, edges) => { const updated = reconcilePortBranches(node, edges); change({ ...process, nodes: process.nodes.map(item => item.id === node.id ? updated.node : item), edges: updated.edges }); }}
                />
              </>
            )}
            {editingEdge && (
              <EdgeProperties
                key={JSON.stringify(editingEdge)}
                edge={editingEdge}
                process={process}
                onSave={(edge) => {
                  const issue = connectionIssue(process, edge.source, edge.target, edge.branch, edge.id, edge.targetPort);
                  if (issue) {
                    setError(issue);
                    return;
                  }
                  change({
                    ...process,
                    edges: process.edges.map((item) => (item.id === edge.id ? edge : item)),
                  });
                }}
                onDelete={requestDeleteSelection}
              />
            )}
          </EditorPanel>
        )}
      </div>
      {liveRun && (
        <section className="bp-live-inspect" aria-label="Журнал рабочего запуска">
          <div className="bp-row bp-section-title">
            <Text as="h2" variant="h4">
              {formatLiveRunHeading(runStatuses[liveRun.status], liveRecord!.leadId, liveLead?.candidateId)}
            </Text>
            <Button size={Size.Sm} type={Type.Flat} onClick={exitLiveRun}>
              Вернуться к редактированию
            </Button>
          </div>
          <Text>Показана опубликованная схема этого запуска. Редактор временно заблокирован.</Text>
          {liveRun.pending.map((item) => (
            <Text key={item.id}>{item.message}</Text>
          ))}
          <div className="bp-log" aria-label="Журнал шагов запуска">
            {liveRun.log.map((entry) => (
              <div key={entry.step} className="bp-log-entry">
                <Button size={Size.Sm} type={Type.Flat} onClick={() => focusNode(entry.nodeId)}>
                  {entry.step}. {entry.message}
                </Button>
                <Text variant="c2">
                  Вход:{' '}
                  {Object.entries(entry.input?.fields ?? entry.lead.fields)
                    .map(([key, value]) => {
                      const field = processFields.find((item) => item.value === key);
                      return `${field?.label ?? key}: ${describeFieldValue(field, value)}`;
                    })
                    .join(' · ') || 'Нет данных'}{' '}
                  · Этап: {stageTitle(entry.lead.stageId)}
                </Text>
              </div>
            ))}
          </div>
        </section>
      )}
      {showIssues && !liveRun && issues.length > 0 && (
        <section className="bp-validation" aria-label="Ошибки схемы">
          <div className="bp-row bp-section-title">
            <Text weight="bold">Исправьте перед запуском · {issues.length}</Text>
            <Button size={Size.Xs} type={Type.Flat} onClick={() => setShowIssues(false)}>
              Скрыть
            </Button>
          </div>
          <div className="bp-issue-list">
            {issues.map((issue, index) => (
              <Button
                key={index}
                size={Size.Sm}
                type={Type.Flat}
                onClick={() => {
                  if (issue.nodeId) focusNode(issue.nodeId);
                  else if (issue.edgeId) setSelected({ kind: 'edge', id: issue.edgeId });
                }}
              >
                {issue.message}
              </Button>
            ))}
          </div>
        </section>
      )}
      {showSimulation && !liveRun && (
        <SimulationPanel
          key={process.id}
          fields={processFields}
          liveFields={liveFields}
          showEventControls={true}
          initialEvent={(() => {
            const entry = entryNodes(process)[0];
            const trigger = entry?.config.activation ?? (entry?.kind === 'automation' && !entry.config.triggerMode ? entry.config.triggers?.[0] : entry?.config);
            return trigger?.event ? { kind: trigger.event, field: trigger.field ?? '' } : undefined;
          })()}
          leads={leads}
          stages={stages}
          run={run}
          onStart={start}
          onStageChange={stageId => setRun(current => current ? updateSimulationStage(current, stageId) : current)}
          onFieldChange={(field, value) =>
            setRun((current) => (current ? updateSimulationField(current, field, value) : current))
          }
          onStep={() => setRun((current) => (current ? stepSimulation(current) : null))}
          onStop={() => {
            setPlaying(false);
            setRun((current) => (current ? stopSimulation(current) : null));
          }}
          onResume={(id, decision) =>
            setRun((current) => (current ? resumePending(current, id, decision) : null))
          }
          playing={playing}
          onPlaying={setPlaying}
          onFocus={focusNode}
          onClose={closeSimulation}
        />
      )}
      {showJson && (
        <Modal open size={Size.Md} title="Структура процесса" onOpenChange={(open) => setShowJson(open)}>
          <TextArea size={Size.Sm} label="JSON текущей схемы" readOnly rows={22} value={JSON.stringify(process, null, 2)} />
        </Modal>
      )}
      {pendingDelete && deleteCopy && (
        <Modal
          open
          size={Size.Sm}
          title={deleteCopy.title}
          subtitle={deleteCopy.subtitle}
          onOpenChange={(open) => {
            if (!open) setPendingDelete(null);
          }}
          bottomSlot={
            <div className="bp-modal-footer">
              <Button size={Size.Sm} type={Type.Flat} onClick={() => setPendingDelete(null)}>
                Отмена
              </Button>
              <Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={confirmDelete}>
                Удалить
              </Button>
            </div>
          }
        >
          <Text>{deleteCopy.body}</Text>
        </Modal>
      )}
      {showProcesses && <Modal open size={Size.Md} title="Процессы воронки" onOpenChange={setShowProcesses}>
        <div className="bp-stack">
          <Input size={Size.Sm} label="Название процесса" value={process.name} maxLength={100} onChange={event => change({ ...process, name: event.target.value })} />
          <Text variant="b3" className="bp-rule-hint">Название сохраняется вместе со схемой.</Text>
          {(currentFunnel.automations ?? []).map(item => (
            <Button
              key={item.id}
              size={Size.Sm}
              type={Type.Flat}
              color={Color.Secondary}
              disabled={item.id === process.id}
              onClick={() => (modified ? setPendingProcessId(item.id) : openProcess(item.id))}
            >
              {item.name} · {item.published ? 'Опубликован' : 'Черновик'}
            </Button>
          ))}
          <Button size={Size.Sm} type={Type.Fill} onClick={() => (modified ? setPendingProcessId('new') : openProcess('new'))}>
            Новый процесс
          </Button>
        </div>
      </Modal>}
      {pendingProcessId && (
        <Modal
          open
          size={Size.Sm}
          title="Открыть другой процесс?"
          subtitle={pendingProcessId === 'new' ? 'Новый процесс' : (currentFunnel.automations ?? []).find(item => item.id === pendingProcessId)?.name}
          onOpenChange={open => { if (!open) setPendingProcessId(null); }}
          bottomSlot={
            <div className="bp-modal-footer">
              <Button size={Size.Sm} type={Type.Flat} onClick={() => setPendingProcessId(null)}>Остаться</Button>
              <Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={() => openProcess(pendingProcessId)}>Выйти без сохранения</Button>
            </div>
          }
        >
          <Text>Несохранённые изменения текущей схемы будут потеряны.</Text>
        </Modal>
      )}
      {showRuns && <Modal open title="Журнал запусков" onOpenChange={setShowRuns}>
        <div className="bp-stack">
          <Button type={Type.Flat} onClick={() => { exitLiveRun(); setShowRuns(false); }}>Редактирование схемы</Button>
          {Object.values(state.runs ?? {}).filter(item => item.funnelId === funnel.id && item.automationId === process.id).reverse().map(item => <Button key={item.id} type={Type.Flat} onClick={() => openLiveRun(item.id)}>Лид №{item.leadId} · {runStatuses[item.simulation.status]} · {new Date(item.createdAt).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}</Button>)}
          {!Object.values(state.runs ?? {}).some(item => item.funnelId === funnel.id && item.automationId === process.id) && <Text>Запусков пока нет. После публикации здесь появится история выполнения.</Text>}
          <Text variant="c2">Исполнение сохраняется в этом браузере. Ожидания восстанавливаются после открытия приложения.</Text>
        </div>
      </Modal>}
    </div>
  );
}
function EdgeProperties({
  edge,
  process,
  onSave,
  onDelete,
}: {
  edge: AutomationEdge;
  process: Automation;
  onSave: (edge: AutomationEdge) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(edge);
  const source = process.nodes.find((node) => node.id === draft.source)!;
  return (
    <form
      className="bp-stack"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <EditorInput
        label="Подпись"
        value={draft.title}
        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
      />
      <EditorChoice
        label="Из блока"
        value={draft.source}
        options={process.nodes
          .filter((node) => node.kind !== 'end')
          .map((node) => ({ value: node.id, label: node.title }))}
        onChange={(id) =>
          setDraft({
            ...draft,
            source: id,
            branch: ports(process.nodes.find((node) => node.id === id)!)[0]?.id ?? '',
          })
        }
      />
      <EditorChoice
        label="Тип перехода"
        value={draft.branch}
        options={ports(source).map((port) => ({ value: port.id, label: port.title }))}
        onChange={(branch) => setDraft({ ...draft, branch })}
      />
      <EditorChoice
        label="В блок"
        value={draft.target}
        options={process.nodes
          .filter((node) => inputPorts(node).length > 0)
          .map((node) => ({ value: node.id, label: node.title }))}
        onChange={(target) => setDraft({ ...draft, target, targetPort: inputPorts(process.nodes.find(node => node.id === target)!)[0]?.id })}
      />
      <EditorChoice label="Вход" value={draft.targetPort ?? 'input'} options={inputPorts(process.nodes.find(node => node.id === draft.target)!).map(port => ({ value: port.id, label: port.title }))} onChange={targetPort => setDraft({ ...draft, targetPort })} />
      <Button htmlType="submit" size={Size.Sm}>
        Применить
      </Button>
      <Button type={Type.Flat} color={Color.Danger} size={Size.Sm} onClick={onDelete}>
        Удалить переход
      </Button>
    </form>
  );
}
