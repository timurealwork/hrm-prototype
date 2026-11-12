'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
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
  PanelLeft,
  ChevronRight,
  ArrowLeft,
  Search,
  GitBranch,
  UserRound,
  Zap,
  CheckCircle2,
  Undo2,
  Redo2,
  LayoutGrid,
  CheckCheck,
  FlaskConical,
  Braces,
  Copy,
  Trash2,
  X,
  List,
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
import { autoLayout, demoLeads } from '@/lib/automation/demo';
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
  type Simulation,
} from '@/lib/automation/runtime';
import { Choice } from '../kit-field';
import { AutomationCanvas, blockIcons, type Selected } from './canvas';
import { NodeProperties } from './properties';
import { SimulationPanel } from './simulation-panel';
import './styles.css';

function testValue(value: unknown): Value {
  return value == null ? null : structuredClone(value);
}

type WorkspaceOptions = { active?: boolean; onDirtyChange?: (dirty: boolean) => void };
function contentSnapshot(process: Automation) { return JSON.stringify({ ...process, viewport: undefined }); }

export function AutomationWorkspace({ funnelId, processId, active = true, onDirtyChange }: { funnelId: string; processId?: string } & WorkspaceOptions) {
  const { state } = useHrm();

  const funnel = funnelCatalog(state).find((item) => item.id === funnelId);
  if (funnel && processId && !funnel.automations?.some(item => item.id === processId)) {
    return <Alert title="Автоматизация не найдена" type={Color.Warning} />;
  }
  return funnel ? (
    <Workspace key={`${funnelId}:${processId ?? ''}`} funnel={funnel} processId={processId} active={active} onDirtyChange={onDirtyChange} />
  ) : (
    <Alert title="Воронка не найдена" type={Color.Warning} />
  );
}
function Workspace({ funnel, processId, active, onDirtyChange }: { funnel: FunnelConfig; processId?: string } & WorkspaceOptions) {
  const { state, transact } = useHrm();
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
  const [libraryOpen, setLibraryOpen] = useState(true);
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
  const [deleting, setDeleting] = useState(false);
  const [showRuns, setShowRuns] = useState(false);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [fitRequest, setFitRequest] = useState(0);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<string | null>(null);
  const dirty = !baseline || contentSnapshot(process) !== contentSnapshot(JSON.parse(baseline));
  const modified = dirty && (expected.current !== null || contentSnapshot(process) !== contentSnapshot(JSON.parse(pristine.current)));
  useEffect(() => { onDirtyChange?.(modified || pending); }, [modified, pending, onDirtyChange]);
  useEffect(() => { if (!active) setPlaying(false); }, [active]);
  const locked = !!liveRun || !!run && ['running', 'waiting'].includes(run.status);
  const currentFunnel = useMemo(
    () => funnelCatalog(state).find((item) => item.id === funnel.id)!,
    [state, funnel.id],
  );
  const stages = process.example?.stages ?? currentFunnel.stages;
  const processFields = useMemo(() => {
    if (process.example) return process.example.fields;
    return registeredFields(state, funnel.id);
  }, [process.example, state, funnel.id]);
  const issues = useMemo(
    () =>
      validateAutomation(
        process,
        stages.map((stage) => stage.id),
        processFields,
      ),
    [process, stages, processFields],
  );
  const selectedNode = process.nodes.find((node) => selected?.kind === 'node' && node.id === selected.id);
  const selectedEdge = process.edges.find((edge) => selected?.kind === 'edge' && edge.id === selected.id);
  const liveFields = process.nodes.some((node) => node.kind === 'wait' && node.config.waitMode === 'condition' || node.kind === 'wait-field' || node.kind === 'automation' && node.config.triggerMode);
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
    setSelected({ kind: 'node', id });
    setFocus({ id, nonce: Date.now() });
  }
  function add(kind: BlockKind, position = { x: Math.max(60, ...process.nodes.map(node => node.position.x)) + 360, y: 120 }) {
    if (locked) return;
    const node = createNode(kind, position);
    if (kind === 'parallel-split') node.outputs = [{ id: crypto.randomUUID(), title: 'Ветка 1' }, { id: crypto.randomUUID(), title: 'Ветка 2' }];
    if (kind === 'parallel-join') node.inputs = [{ id: 'input', title: 'Ветка 1' }, { id: crypto.randomUUID(), title: 'Ветка 2' }];
    change({ ...process, nodes: [...process.nodes, node] });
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
  function copy() {
    if (!selectedNode) return;
    const node = {
      ...structuredClone(selectedNode),
      id: crypto.randomUUID(),
      title: selectedNode.title + ' (копия)',
      position: { x: selectedNode.position.x + 60, y: selectedNode.position.y + 60 },
    };
    change({ ...process, nodes: [...process.nodes, node] });
    setSelected({ kind: 'node', id: node.id });
  }
  function start(lead: TestLead, event: SimulationEvent) {
    setShowIssues(true);
    setError('');
    if (issues.length) {
      setError('Исправьте ошибки схемы перед запуском.');
      if (issues[0].nodeId) focusNode(issues[0].nodeId);
      return;
    }
    try {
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
  return (
    <div className="bp-workspace">
      <header className="bp-header">
        <div className="bp-header-title"><Text weight="bold">{process.name}</Text><Text variant="c2">Автоматизация</Text></div>
        <div className="bp-header-save">
          <Text className="bp-save-status" variant="c2"><CheckCircle2 size={16} aria-hidden="true" />{dirty ? 'Есть изменения' : 'Сохранено'}</Text>
          {dirty && <Button size={Size.Sm} type={Type.Flat} disabled={pending || locked} onClick={save}>Сохранить</Button>}
          <ButtonDrop type={Type.Flat} color={Color.Secondary} size={Size.Sm} placeholder="Меню" items={[
            { value: 'layout', label: 'Выровнять схему', icon: LayoutGrid, disabled: locked, onClick: () => { change(autoLayout(process)); setFitRequest(value => value + 1); } },
            { value: 'check', label: 'Проверить схему', icon: CheckCheck, onClick: () => { setShowIssues(value => !value); setMessage(issues.length ? '' : 'Схема готова к симуляции.'); } },
            { value: 'simulation', label: 'Симуляция', icon: FlaskConical, onClick: () => setShowSimulation(true) },
            { value: 'runs', label: 'Журнал запусков', icon: List, onClick: () => setShowRuns(true) },
            { value: 'json', label: 'Открыть JSON', icon: Braces, onClick: () => setShowJson(true) },
          ]} />
          <Button size={Size.Sm} type={Type.Fill} disabled={pending || locked} onClick={publish}>Опубликовать</Button>
        </div>
      </header>
      {error && <Alert className="lab-inline-alert" role="alert" type={Color.Danger} title={error} />}
      {message && <Alert className="lab-inline-alert" role="status" title={message} />}
      <div className="bp-editor-layout" data-library={libraryOpen}>
        <div className="bp-floating-tools" aria-label="Инструменты конструктора">
          <Button size={Size.Sm} type={Type.Flat} iconOnly={PanelLeft} aria-label={libraryOpen ? 'Скрыть библиотеку' : 'Показать библиотеку'} aria-pressed={libraryOpen} onClick={() => setLibraryOpen(value => !value)} />
          <div className="bp-history-tools">
            <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} iconOnly={Undo2} aria-label="Отменить изменение" disabled={!history.past.length || locked} onClick={() => { setHistory(current => ({ past: current.past.slice(0, -1), present: current.past.at(-1)!, future: [current.present, ...current.future] })); setRun(null); }} />
            <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} iconOnly={Redo2} aria-label="Повторить изменение" disabled={!history.future.length || locked} onClick={() => { setHistory(current => ({ past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1) })); setRun(null); }} />
          </div>
        </div>
        {libraryOpen && (
          <aside className="bp-library" aria-label="Библиотека блоков">
            <div className="bp-library-heading">
              {libraryCategory && <IconButton icon={ArrowLeft} type={Type.Flat} size={Size.Xs} color={Color.Secondary} aria-label="Назад к разделам библиотеки" onClick={() => { setLibraryCategory(null); setLibrarySearch(''); }} />}
              <Text weight="bold">{libraryCategory ?? 'Библиотека нод'}</Text>
              <IconButton icon={X} type={Type.Flat} size={Size.Xs} color={Color.Secondary} aria-label="Скрыть библиотеку" onClick={() => setLibraryOpen(false)} />
            </div>
            <div className="bp-library-search"><Input
              size={Size.Xs}
              iconLeft={Search}
              label={libraryCategory ? "Поиск в разделе" : "Поиск нод"}
              value={librarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
            /></div>
            <nav className="bp-library-nav" aria-label={libraryCategory ?? 'Разделы библиотеки'}>
            {nodeLibrary.filter(category => !libraryCategory || category.title === libraryCategory).map(category => {
              const kinds = category.kinds.filter(kind => blockCatalog[kind].title.toLocaleLowerCase('ru-RU').includes(librarySearch.toLocaleLowerCase('ru-RU')));
              if (!kinds.length) return null;
              return <div className="bp-library-group" key={category.title}>
                {!librarySearch && !libraryCategory ? <ListItem size={Size.Sm} wrapText={false} iconLeft={category.title === 'Триггеры' ? Zap : category.title === 'Работа с лидом' ? UserRound : GitBranch} iconRight={ChevronRight} onClick={() => setLibraryCategory(category.title)}>{category.title}</ListItem> : <>
                  {librarySearch && !libraryCategory && <Text className="bp-library-category" variant="c2">{category.title}</Text>}
                  {kinds.map(kind => <ListItem key={kind} className="bp-library-item" size={Size.Sm} wrapText={false} iconLeft={blockIcons[kind]} draggable={!locked} disabled={locked} onDragStart={event => { event.dataTransfer.setData('application/hrm-block', kind); event.dataTransfer.effectAllowed = 'copy'; }} onClick={() => add(kind)}>{blockCatalog[kind].title}</ListItem>)}
                </>}
              </div>;
            })}
            {librarySearch && !nodeLibrary.filter(category => !libraryCategory || category.title === libraryCategory).some(category => category.kinds.some(kind => blockCatalog[kind].title.toLocaleLowerCase('ru-RU').includes(librarySearch.toLocaleLowerCase('ru-RU')))) && <Text variant="c2">Ноды не найдены</Text>}
            </nav>
          </aside>
        )}
        <AutomationCanvas
          process={liveRun?.process ?? process}
          onChange={change}
          selected={selected}
          onSelect={setSelected}
          issues={showIssues ? issues : []}
          run={liveRun ?? run}
          locked={locked}
          focus={focus}
          fitRequest={fitRequest}
          onError={setError}
          onConnecting={setPending}
          onAdd={add}
          stages={stages}
          fields={processFields}
        />
        {(selectedNode || selectedEdge) && !locked && (
          <aside className="bp-inspector" aria-label="Свойства элемента">
            <div className="bp-row bp-section-title">
              <Text weight="bold">Настройка ноды</Text>
              <Button
                size={Size.Xs}
                type={Type.Flat}
                iconOnly={X}
                aria-label="Закрыть свойства"
                onClick={() => setSelected(null)}
              />
            </div>
            {selectedNode && showIssues && issues.some((issue) => issue.nodeId === selectedNode.id) && (
              <Alert
                className="lab-inline-alert"
                type={Color.Danger}
                title="Проверьте параметры блока"
                description={issues
                  .filter((issue) => issue.nodeId === selectedNode?.id)
                  .map((issue) => issue.message)
                  .join(' ')}
              />
            )}
            {selectedNode && (
              <>
                <div className="bp-row"><Button type={Type.Flat} size={Size.Xs} color={Color.Secondary} iconLeft={Copy} onClick={copy}>Копировать</Button><Button type={Type.Flat} size={Size.Xs} color={Color.Danger} iconLeft={Trash2} onClick={() => setDeleting(true)}>Удалить</Button></div>
                <NodeProperties
                  funnelId={funnel.id}
                  node={selectedNode}
                  process={process}
                  stages={stages}
                  processFields={processFields}
                  onChange={(node) =>
                    change({
                      ...process,
                      nodes: process.nodes.map((item) => (item.id === node.id ? node : item)),
                    })
                  }
                  onCopy={copy}
                  onDelete={() => setDeleting(true)}
                  onPortsChange={(node, edges) => change({ ...process, nodes: process.nodes.map(item => item.id === node.id ? node : item), edges })}
                />
              </>
            )}
            {selectedEdge && (
              <EdgeProperties
                key={JSON.stringify(selectedEdge)}
                edge={selectedEdge}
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
                onDelete={() => setDeleting(true)}
              />
            )}
          </aside>
        )}
      </div>
      {liveRun && <section className="bp-validation" aria-label="Журнал рабочего запуска"><Text as="h2" variant="h4">{runStatuses[liveRun.status]} · Лид №{liveRecord!.leadId} · Участие {liveRecord!.leadId}</Text><Text>Показана опубликованная схема этого запуска.</Text>{liveRun.pending.map(item => <Text key={item.id}>{item.message}</Text>)}<div className="bp-log">{liveRun.log.map(entry => <div key={entry.step}><Button size={Size.Sm} type={Type.Flat} onClick={() => focusNode(entry.nodeId)}>{entry.step}. {entry.message}</Button><Text variant="c2">Вход: {JSON.stringify(entry.input?.fields ?? entry.lead.fields)} · Этап: {entry.lead.stageId}</Text></div>)}</div></section>}
      {showIssues && issues.length > 0 && (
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
      {showSimulation && (
        <SimulationPanel
          key={process.id}
          fields={processFields}
          liveFields={liveFields}
          showEventControls={true}
          initialEvent={(() => {
            const entry = entryNodes(process)[0];
            const trigger = entry?.kind === 'automation' && !entry.config.triggerMode ? entry.config.triggers?.[0] : entry?.config;
            return trigger?.event ? { kind: trigger.event, field: trigger.field ?? '' } : undefined;
          })()}
          leads={leads}
          stages={stages}
          run={run}
          onStart={start}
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
          onClose={() => {
            setShowSimulation(false);
            setPlaying(false);
            setRun((current) =>
              current && ['running', 'waiting'].includes(current.status) ? stopSimulation(current) : current,
            );
          }}
        />
      )}
      {showJson && (
        <Modal open size={Size.Md} title="Структура процесса" onOpenChange={(open) => setShowJson(open)}>
          <TextArea label="JSON текущей схемы" readOnly rows={22} value={JSON.stringify(process, null, 2)} />
        </Modal>
      )}
      {deleting && (
        <Modal
          open
          size={Size.Md}
          title="Удалить выбранный элемент?"
          onOpenChange={(open) => {
            if (!open) setDeleting(false);
          }}
          bottomSlot={
            <div className="bp-row">
              <Button type={Type.Flat} onClick={() => setDeleting(false)}>
                Отмена
              </Button>
              <Button
                color={Color.Danger}
                onClick={() => {
                  change({
                    ...process,
                    nodes: process.nodes.filter((node) => node.id !== selectedNode?.id),
                    edges: process.edges.filter((edge) =>
                      selectedNode
                        ? edge.source !== selectedNode.id && edge.target !== selectedNode.id
                        : edge.id !== selectedEdge?.id,
                    ),
                  });
                  setDeleting(false);
                  setSelected(null);
                }}
              >
                Удалить
              </Button>
            </div>
          }
        >
          <Text>
            {selectedNode ? 'Блок и все его связи будут удалены.' : 'Выбранный переход будет удалён.'}
          </Text>
        </Modal>
      )}
      {showRuns && <Modal open title="Журнал запусков" onOpenChange={setShowRuns}>
        <div className="bp-stack">
          <Button type={Type.Flat} onClick={() => { setLiveRunId(''); setShowRuns(false); }}>Редактирование схемы</Button>
          {Object.values(state.runs ?? {}).filter(item => item.funnelId === funnel.id && item.automationId === process.id).reverse().map(item => <Button key={item.id} type={Type.Flat} onClick={() => { setLiveRunId(item.id); setShowRuns(false); }}>Лид №{item.leadId} · {runStatuses[item.simulation.status]} · {new Date(item.createdAt).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}</Button>)}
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
      <Text as="h2" variant="h4">
        Переход
      </Text>
      <Input
        label="Подпись"
        value={draft.title}
        onChange={(event) => setDraft({ ...draft, title: event.target.value })}
      />
      <Choice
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
      <Choice
        label="Тип перехода"
        value={draft.branch}
        options={ports(source).map((port) => ({ value: port.id, label: port.title }))}
        onChange={(branch) => setDraft({ ...draft, branch })}
      />
      <Choice
        label="В блок"
        value={draft.target}
        options={process.nodes
          .filter((node) => inputPorts(node).length > 0)
          .map((node) => ({ value: node.id, label: node.title }))}
        onChange={(target) => setDraft({ ...draft, target, targetPort: inputPorts(process.nodes.find(node => node.id === target)!)[0]?.id })}
      />
      <Choice label="Вход" value={draft.targetPort ?? 'input'} options={inputPorts(process.nodes.find(node => node.id === draft.target)!).map(port => ({ value: port.id, label: port.title }))} onChange={targetPort => setDraft({ ...draft, targetPort })} />
      <Button htmlType="submit" size={Size.Sm}>
        Применить
      </Button>
      <Button type={Type.Flat} color={Color.Danger} size={Size.Sm} onClick={onDelete}>
        Удалить переход
      </Button>
    </form>
  );
}
