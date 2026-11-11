'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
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
  Plus,
  Undo2,
  Redo2,
  LayoutGrid,
  CheckCheck,
  FlaskConical,
  Braces,
  Copy,
  Trash2,
  X,
} from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { projectLead } from '@/lib/hrm/selectors';
import { type FunnelConfig } from '@/lib/hrm/model';
import {
  blockCatalog,
  blockKinds,
  createAutomation,
  createNode,
  fields,
  ports,
  type Automation,
  type AutomationEdge,
  type BlockKind,
  type ProcessField,
  type SimulationEvent,
  type TestLead,
  type Value,
} from '@/lib/automation/model';
import { autoLayout, demoLeads, hiringAutomationExample } from '@/lib/automation/demo';
import { connectionIssue, validateAutomation } from '@/lib/automation/validate';
import { saveAutomation } from '@/lib/automation/storage';
import { cloneAutomation } from '@/lib/automation/clone';
import {
  resumePending,
  startSimulation,
  stepSimulation,
  stopSimulation,
  updateSimulationField,
  type Simulation,
} from '@/lib/automation/runtime';
import { funnelEditorHref } from '../navigation';
import { Choice } from '../kit-field';
import { AutomationCanvas, blockIcons, type Selected } from './canvas';
import { NodeProperties } from './properties';
import { SimulationPanel } from './simulation-panel';
import './styles.css';

function testValue(value: unknown): Value {
  if (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number') return value;
  if (Array.isArray(value)) return value.map(testValue).join(', ');
  if (value && typeof value === 'object' && 'name' in value && typeof value.name === 'string') return value.name;
  return '';
}

export function AutomationWorkspace({ funnelId }: { funnelId: string }) {
  const { state } = useHrm();

  const funnel = funnelCatalog(state).find((item) => item.id === funnelId);
  return funnel ? (
    <Workspace key={funnelId} funnel={funnel} />
  ) : (
    <Alert title="Воронка не найдена" type={Color.Warning} />
  );
}
function Workspace({ funnel }: { funnel: FunnelConfig }) {
  const { state, transact } = useHrm();
  const [history, setHistory] = useState<{ past: Automation[]; present: Automation; future: Automation[] }>(
    () => ({ past: [], present: structuredClone(funnel.automations?.[0] ?? createAutomation()), future: [] }),
  );
  const process = history.present;
  const pristine = useRef(JSON.stringify(process));
  const [baseline, setBaseline] = useState(() =>
    funnel.automations?.[0] ? JSON.stringify(funnel.automations[0]) : '',
  );
  const expected = useRef<string | null>(
    funnel.automations?.[0] ? JSON.stringify(funnel.automations[0]) : null,
  );
  const [selected, setSelected] = useState<Selected>(null);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [showIssues, setShowIssues] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [showSimulation, setShowSimulation] = useState(false);
  const [run, setRun] = useState<Simulation | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [nextProcess, setNextProcess] = useState<Automation | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [fitRequest, setFitRequest] = useState(() => process.example ? 1 : 0);
  const [librarySearch, setLibrarySearch] = useState('');
  const dirty = JSON.stringify(process) !== baseline;
  const locked = !!run && ['running', 'waiting'].includes(run.status);
  const currentFunnel = useMemo(
    () => funnelCatalog(state).find((item) => item.id === funnel.id)!,
    [state, funnel.id],
  );
  const stages = process.example?.stages ?? currentFunnel.stages;
  const processFields = useMemo(() => {
    if (process.example) return process.example.fields;
    const options = new Map(fields.map((field) => [field.value, field]));
    for (const binding of currentFunnel.bindings) {
      const field = state.definitions[binding.fieldId];
      if (binding.enabled && field && !field.retired) {
        options.set(field.key, { value: field.key, label: field.label, type: field.type === 'number' ? 'number' : 'text' });
      }
    }
    return [...options.values()];
  }, [process.example, currentFunnel.bindings, state.definitions]);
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
  const liveFields = process.nodes.some((node) => node.kind === 'automation' && node.config.triggerMode);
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
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  useEffect(() => {
    if (!playing || run?.status !== 'running') return;
    const timeout = setTimeout(() => setRun((current) => (current ? stepSimulation(current) : null)), 600);
    return () => clearTimeout(timeout);
  }, [playing, run]);
  function change(next: Automation) {
    if (locked || JSON.stringify(next) === JSON.stringify(process)) return;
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
  function load(next: Automation) {
    const saved = currentFunnel.automations?.find((item) => item.id === next.id);
    setHistory({ past: [], present: structuredClone(next), future: [] });
    expected.current = saved ? JSON.stringify(saved) : null;
    pristine.current = JSON.stringify(next);
    setBaseline(saved ? JSON.stringify(saved) : '');
    setNextProcess(null);
    setSelected(null);
    setRun(null);
    setPlaying(false);
    setError('');
    setMessage('');
    setShowIssues(false);
    setPending(false);
    setFitRequest((value) => value + 1);
  }
  function requestLoad(next: Automation) {
    if (dirty && (expected.current !== null || JSON.stringify(process) !== pristine.current))
      setNextProcess(next);
    else load(next);
  }
  function focusNode(id: string) {
    setSelected({ kind: 'node', id });
    setFocus({ id, nonce: Date.now() });
  }
  function add(kind: BlockKind, position = { x: 300, y: process.nodes.length * 180 + 60 }) {
    if (locked) return;
    const node = createNode(kind, position);
    change({ ...process, nodes: [...process.nodes, node] });
    setSelected({ kind: 'node', id: node.id });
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
  const choices = [
    ...(currentFunnel.automations ?? []).filter((item) => item.id !== process.id),
    process,
  ].map((item) => ({ value: item.id, label: item.name || 'Без названия' }));
  return (
    <div className="bp-workspace">
      <header className="bp-header">
        <Button asChild size={Size.Sm} type={Type.Ghost}>
          <Link
            href={funnelEditorHref(funnel.id)}
            onClick={(event) => {
              if (dirty || locked) {
                event.preventDefault();
                setLeaving(true);
              }
            }}
          >
            К настройкам воронки
          </Link>
        </Button>
        <div className="bp-header-title">
          <Text as="h1" variant="h4" weight="bold">
            Автоматизации
          </Text>
          <Text>{funnel.title}</Text>
        </div>
        <div className="bp-header-save">
          <Text>{dirty ? 'Черновик изменён' : 'Сохранено'}</Text>
          <Button size={Size.Sm} disabled={!dirty || pending || locked} onClick={save}>
            Сохранить
          </Button>
        </div>
      </header>
      <div className="bp-process-bar">
        <Choice
          label="Процесс"
          value={process.id}
          options={choices}
          disabled={locked}
          onChange={(id) => {
            const saved = currentFunnel.automations?.find((item) => item.id === id);
            if (saved && id !== process.id) requestLoad(saved);
          }}
        />
        <Input
          label="Название процесса"
          value={process.name}
          maxLength={100}
          disabled={locked}
          onChange={(event) => change({ ...process, name: event.target.value })}
        />
        <Button
          size={Size.Sm}
          type={Type.Outline}
          iconLeft={Plus}
          disabled={locked}
          onClick={() => requestLoad(createAutomation())}
        >
          Новый процесс
        </Button>
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          disabled={locked}
          onClick={() => requestLoad(hiringAutomationExample())}
        >
          Открыть пример
        </Button>
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          disabled={locked}
          onClick={() => {
            const copy = cloneAutomation(process);
            copy.name += ' (копия)';
            requestLoad(copy);
          }}
        >
          Копия процесса
        </Button>
      </div>
      <div className="bp-toolbar" aria-label="Инструменты конструктора">
        <Button
          size={Size.Sm}
          type={libraryOpen ? Type.Outline : Type.Ghost}
          iconLeft={PanelLeft}
          aria-pressed={libraryOpen}
          onClick={() => setLibraryOpen((value) => !value)}
        >
          Блоки
        </Button>
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          iconOnly={Undo2}
          aria-label="Отменить изменение"
          disabled={!history.past.length || locked}
          onClick={() => {
            setHistory((current) => ({
              past: current.past.slice(0, -1),
              present: current.past.at(-1)!,
              future: [current.present, ...current.future],
            }));
            setRun(null);
          }}
        />
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          iconOnly={Redo2}
          aria-label="Повторить изменение"
          disabled={!history.future.length || locked}
          onClick={() => {
            setHistory((current) => ({
              past: [...current.past, current.present],
              present: current.future[0],
              future: current.future.slice(1),
            }));
            setRun(null);
          }}
        />
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          iconOnly={Copy}
          aria-label="Копировать выбранный блок"
          disabled={!selectedNode || locked}
          onClick={copy}
        />
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          iconOnly={Trash2}
          aria-label="Удалить выбранный элемент"
          disabled={!selected || locked}
          onClick={() => setDeleting(true)}
        />
        <Button
          size={Size.Sm}
          type={Type.Ghost}
          iconLeft={LayoutGrid}
          disabled={locked}
          onClick={() => {
            change(autoLayout(process));
            setFitRequest((value) => value + 1);
          }}
        >
          Выровнять
        </Button>
        <div className="bp-toolbar-end">
          <Button
            size={Size.Sm}
            type={Type.Ghost}
            iconLeft={CheckCheck}
            onClick={() => {
              setShowIssues((value) => !value);
              setMessage(issues.length ? '' : 'Схема готова к симуляции.');
            }}
          >
            Проверить{showIssues && issues.length ? ` · ${issues.length}` : ''}
          </Button>
          <Button size={Size.Sm} type={Type.Ghost} iconLeft={Braces} onClick={() => setShowJson(true)}>
            JSON
          </Button>
          <Button
            size={Size.Sm}
            type={Type.Outline}
            iconLeft={FlaskConical}
            onClick={() => setShowSimulation(true)}
          >
            Симуляция
          </Button>
        </div>
      </div>
      {error && <Alert className="lab-inline-alert" role="alert" type={Color.Danger} title={error} />}
      {message && <Alert className="lab-inline-alert" role="status" title={message} />}
      <div className="bp-editor-layout">
        {libraryOpen && (
          <aside className="bp-library" aria-label="Библиотека блоков">
            <Input
              label="Найти блок"
              value={librarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
            />
            {blockKinds
              .filter((kind) => !['trigger', 'action', 'stage-transition'].includes(kind))
              .filter((kind) => blockCatalog[kind].title.toLowerCase().includes(librarySearch.toLowerCase()))
              .map((kind) => (
                <Button
                  key={kind}
                  className="bp-library-item"
                  size={Size.Sm}
                  type={Type.Ghost}
                  iconLeft={blockIcons[kind]}
                  draggable={!locked}
                  disabled={locked}
                  title={blockCatalog[kind].description}
                  onDragStart={(event) => {
                    event.dataTransfer.setData('application/hrm-block', kind);
                    event.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => add(kind)}
                >
                  {blockCatalog[kind].title}
                </Button>
              ))}
          </aside>
        )}
        <AutomationCanvas
          process={process}
          onChange={change}
          selected={selected}
          onSelect={setSelected}
          issues={showIssues ? issues : []}
          run={run}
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
              <Text>Свойства</Text>
              <Button
                size={Size.Xs}
                type={Type.Ghost}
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
                <NodeProperties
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
                />
              </>
            )}
            {selectedEdge && (
              <EdgeProperties
                key={JSON.stringify(selectedEdge)}
                edge={selectedEdge}
                process={process}
                onSave={(edge) => {
                  const issue = connectionIssue(process, edge.source, edge.target, edge.branch, edge.id);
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
      {showIssues && issues.length > 0 && (
        <section className="bp-validation" aria-label="Ошибки схемы">
          <div className="bp-row bp-section-title">
            <Text weight="bold">Исправьте перед запуском · {issues.length}</Text>
            <Button size={Size.Xs} type={Type.Ghost} onClick={() => setShowIssues(false)}>
              Скрыть
            </Button>
          </div>
          <div className="bp-issue-list">
            {issues.map((issue, index) => (
              <Button
                key={index}
                size={Size.Sm}
                type={Type.Ghost}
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
          showEventControls={!liveFields || process.nodes.some((node) =>
            node.kind === 'trigger' || node.kind === 'wait' || (node.kind === 'automation' && !node.config.triggerMode),
          )}
          initialEvent={(() => {
            const trigger = process.nodes.find((node) => node.kind === 'automation' && !node.config.triggerMode)?.config.triggers?.[0];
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
              <Button type={Type.Ghost} onClick={() => setDeleting(false)}>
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
      {nextProcess && (
        <Modal
          open
          size={Size.Md}
          title="Переключиться без сохранения?"
          onOpenChange={(open) => {
            if (!open) setNextProcess(null);
          }}
          bottomSlot={
            <div className="bp-row">
              <Button type={Type.Ghost} onClick={() => setNextProcess(null)}>
                Остаться
              </Button>
              <Button color={Color.Danger} onClick={() => load(nextProcess)}>
                Переключиться
              </Button>
            </div>
          }
        >
          <Text>Изменения текущего черновика будут потеряны.</Text>
        </Modal>
      )}
      {leaving && (
        <Modal
          open
          size={Size.Md}
          title="Выйти из конструктора?"
          onOpenChange={(open) => {
            if (!open) setLeaving(false);
          }}
          bottomSlot={
            <div className="bp-row">
              <Button type={Type.Ghost} onClick={() => setLeaving(false)}>
                Остаться
              </Button>
              <Button asChild color={Color.Danger}>
                <Link href={funnelEditorHref(funnel.id)}>Выйти</Link>
              </Button>
            </div>
          }
        >
          <Text>Несохранённые изменения будут потеряны. Симуляция будет остановлена.</Text>
        </Modal>
      )}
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
          .filter((node) => node.kind !== 'start')
          .map((node) => ({ value: node.id, label: node.title }))}
        onChange={(target) => setDraft({ ...draft, target })}
      />
      <Button htmlType="submit" size={Size.Sm}>
        Применить
      </Button>
      <Button type={Type.Ghost} color={Color.Danger} size={Size.Sm} onClick={onDelete}>
        Удалить переход
      </Button>
    </form>
  );
}
