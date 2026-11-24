import type { HrmState, LeadRecord, ProcessRun } from '../hrm/model.ts';
import { initializeCustomDefaults, processFields, readField, formatFieldValue, present } from '../hrm/custom-fields.ts';
import { setField } from '../hrm/commands.ts';
import { funnelConfiguredFields } from '../hrm/compat.ts';
import { fieldRequirementStart } from '../hrm/field-requirements.ts';
import { applyLeadAction } from '../../components/design-lab/lead-model.ts';
import { entryNodes, executionKind, type Automation, type ProcessField, type SimulationEvent, type TestLead } from './model.ts';
import { resumePending, startSimulation, stepSimulation, updateSimulationField, updateSimulationStage, type RuntimeEffect, type Simulation } from './runtime.ts';
import { addCandidateToFunnel } from '../hrm/transfer.ts';
import { validateAutomation } from './validate.ts';
import { fieldWaitDescription, sameFieldValue } from './field-wait.ts';
import { conditionEntryMatches, eventMatchesActivation } from './standard-node.ts';

export const runStatuses = { running: 'Выполняется', waiting: 'Ожидает', completed: 'Завершён', error: 'Ошибка', stopped: 'Остановлен' };
export function unpackRun(record: ProcessRun): Simulation { return { ...structuredClone(record.simulation), fired: new Set(record.simulation.fired) }; }
export function packRun(run: Simulation): ProcessRun['simulation'] {
  // Running processes read the latest routes from the funnel before each step.
  const { stageGraph: _, ...context } = run.context;
  return { ...structuredClone({ ...run, context }), fired: [...run.fired] };
}
function requiredFields(state: HrmState, funnel: HrmState['funnels'][number]) {
  return funnelConfiguredFields(state, funnel).flatMap(({ binding, definition }) => {
    const fromStageId = fieldRequirementStart(binding);
    return fromStageId === undefined ? [] : [{
      field: definition.source === 'custom' ? binding.fieldId : definition.key, fromStageId,
    }];
  });
}
function fieldValue(state: HrmState, lead: LeadRecord, field: ProcessField) {
  return readField(state, lead, field.definition?.id ?? field.value);
}
function leadContext(state: HrmState, lead: LeadRecord, fields = processFields(state, lead.funnelId)): TestLead {
  return { id: String(lead.id), name: String(readField(state, lead, 'name') ?? ''), stageId: lead.stageId,
    fields: Object.fromEntries(fields.map(field => [field.value, fieldValue(state, lead, field)])), tasks: [], notifications: [] };
}
type EventOrigin = Pick<SimulationEvent, 'source' | 'sourceRunId' | 'sourceNodeId'>;
type DomainChange = { leadId: number; event: SimulationEvent };

function observeLead(state: HrmState, lead: LeadRecord, fields: ProcessField[]) {
  return { active: lead.active, stageId: lead.stageId,
    fields: Object.fromEntries(fields.map(field => [field.value, fieldValue(state, lead, field)])) };
}

function created(leadId: number, at: string, origin: EventOrigin): DomainChange {
  return { leadId, event: { kind: 'lead-created', field: '', at, ...origin } };
}

function compareLead(
  state: HrmState, lead: LeadRecord, before: ReturnType<typeof observeLead>, fields: ProcessField[], at: string, origin: EventOrigin,
): DomainChange[] {
  const result: DomainChange[] = [];
  if (!lead.active || lead.technical) return result;
  if (lead.stageId && before.stageId !== lead.stageId) result.push({ leadId: lead.id, event: { kind: 'stage-changed', field: 'stage', at, fromStageId: before.stageId, toStageId: lead.stageId, ...origin } });
  if (!before.active) return result;
  for (const field of fields) {
    if (field.value === 'stage') continue;
    const oldValue = before.fields[field.value], newValue = fieldValue(state, lead, field);
    if (sameFieldValue(oldValue, newValue, field)) continue;
    const delta = { field: field.value, at, oldValue: structuredClone(oldValue), newValue: structuredClone(newValue), ...origin };
    result.push({ leadId: lead.id, event: { kind: 'field-changed', ...delta } });
    if (present(newValue)) result.push({ leadId: lead.id, event: { kind: 'field-filled', ...delta } });
  }
  return result;
}

export function domainChanges(before: HrmState, after: HrmState, origin: EventOrigin = { source: 'manual' }): DomainChange[] {
  const result: DomainChange[] = [];
  const fieldsByFunnel = new Map<string, ReturnType<typeof processFields>>();
  const at = new Date().toISOString();
  for (const lead of Object.values(after.leads)) {
    if (!lead.active || lead.technical || lead.automationOnActivation) continue;
    const old = before.leads[lead.id];
    if (!old) { result.push(created(lead.id, at, origin)); continue; }
    let fields = fieldsByFunnel.get(lead.funnelId);
    if (!fields) {
      fields = processFields(after, lead.funnelId);
      fieldsByFunnel.set(lead.funnelId, fields);
    }
    result.push(...compareLead(after, lead, observeLead(before, old, fields), fields, at, origin));
  }
  return result;
}
function matches(process: Automation, event: SimulationEvent, lead: LeadRecord, fields: ProcessField[]): boolean {
  if (process.sourceStageId && process.sourceStageId !== lead.stageId) return false;
  const root = entryNodes(process)[0];
  if (!root) return false;
  const config = root.config;
  if (root.kind === 'lead') {
    if (config.activation) return eventMatchesActivation(config.activation, event, fields);
    if (config.groups?.some(group => group.condition?.children.length)) return conditionEntryMatches(config.groups, event);
    return event.kind === 'lead-created';
  }
  if (root.kind === 'start') return event.kind === 'lead-created';
  if (root.kind === 'automation') return config.triggerMode ? ['lead-created', 'field-changed', 'stage-changed'].includes(event.kind) : !!config.triggers?.some(trigger => trigger.event === event.kind && (!trigger.field || trigger.field === event.field)
    && (!trigger.fromStageId || trigger.fromStageId === event.fromStageId) && (!trigger.stageId || trigger.stageId === event.toStageId));
  return executionKind(root.kind) === 'trigger' && config.event === event.kind && (!config.field || config.field === event.field)
    && (!config.fromStageId || config.fromStageId === event.fromStageId) && (!config.stageId || config.stageId === event.toStageId);
}
function template(text: string | undefined, state: HrmState, record: ProcessRun): string {
  const lead = state.leads[record.leadId];
  return (text ?? '').replace(/\{\{([^}]+)\}\}/g, (_, key: string) => {
    if (key === 'lead.id') return String(lead.id);
    if (key === 'run.id') return record.id;
    if (key === 'process.name') return record.simulation.process.name;
    const def = state.definitions[key] ?? Object.values(state.definitions).find(item => item.key === key);
    return def ? formatFieldValue(def, readField(state, lead, key)) : String(readField(state, lead, key) ?? '');
  });
}
function applyEffect(state: HrmState, record: ProcessRun, effect: RuntimeEffect): { leadId?: number; runId?: string } | undefined {
  const lead = state.leads[record.leadId]; const config = effect.config;
  const id = `${record.id}:${effect.id}`; const now = new Date().toISOString();
  if (config.finishMode === 'funnel') {
    const leadId = addCandidateToFunnel(state, lead.candidateId, config.targetFunnelId!, { confirmed: true, stageId: config.targetStageId, expectedSourceLeadId: lead.id, expectedSourceStageId: lead.stageId, comment: `Автоматизация «${record.simulation.process.name}»` });
    initializeCustomDefaults(state, state.leads[leadId]);
    return { leadId };
  }
  if (config.finishMode === 'process') {
    const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
    const process = funnel.automations?.find(item => item.id === config.targetProcessId)?.published;
    if (!process || process.id === record.automationId) throw new Error('Целевой процесс не опубликован или совпадает с текущим.');
    const transferPath = record.simulation.context.transferPath ?? [record.automationId];
    if (transferPath.includes(process.id)) throw new Error('Обнаружен цикл передачи между процессами.');
    const run = startSimulation(process, leadContext(state, lead), { kind: 'lead-created', field: '', at: now, source: 'automation', sourceRunId: record.id, sourceNodeId: effect.nodeId }, funnel.stages.map(stage => stage.id), { transferred: true, transferPath: [...transferPath, process.id], stages: funnel.stages, fields: processFields(state, lead.funnelId), required: requiredFields(state, funnel) });
    state.runs![id] = { id, leadId: lead.id, funnelId: lead.funnelId, automationId: process.id, createdAt: now, simulation: packRun(run) };
    return { runId: id };
  }
  switch (config.action) {
    case 'assign-owner': {
      const result = applyLeadAction(state, { kind: 'owner', ids: [lead.id], value: config.owner!, comment: '' });
      if (result.failures.length) throw new Error(result.failures.join(' '));
      break;
    }
    case 'stage-transition': {
      if (!config.stageId) throw new Error('Целевой этап отсутствует.');
      const result = applyLeadAction(state, { kind: 'stage', ids: [lead.id], value: config.stageId, comment: config.rejectionReason ?? '' });
      if (result.failures.length) throw new Error(result.failures.join(' '));
      break;
    }
    case 'set-field': {
      if (config.field === 'stage') { applyEffect(state, record, { ...effect, config: { ...config, action: 'stage-transition', stageId: config.value } }); break; }
      if (config.field === 'owner') { applyEffect(state, record, { ...effect, config: { ...config, action: 'assign-owner', owner: config.value } }); break; }
      const def = state.definitions[config.field!] ?? Object.values(state.definitions).find(item => item.key === config.field);
      if (!def || def.retired) throw new Error('Поле действия удалено или недоступно.');
      const value = config.typedValue !== undefined ? config.typedValue : def.type === 'number' ? Number(config.value) : config.value ?? '';
      setField(state, lead.id, def.id, value, true);
      break;
    }
    case 'task':
      if (!state.tasks![id]) state.tasks![id] = { id, leadId: lead.id, runId: record.id, nodeId: effect.nodeId,
        title: template(config.subject || config.message, state, record), description: template(config.message, state, record),
        creator: config.creator && config.creator !== '{{owner}}' ? config.creator : lead.owner, assignee: config.owner && config.owner !== '{{owner}}' ? config.owner : lead.owner, startsAt: config.startsAt, endsAt: config.endsAt,
        deadline: config.deadline, important: !!config.important, allowDeadlineChange: !!config.allowDeadlineChange,
        plannedMinutes: config.plannedMinutes ?? 0, tags: (config.tags ?? []).map(tag => tag.trim()).filter(Boolean), status: 'open', createdAt: effect.taskCreatedAt === undefined ? now : new Date(effect.taskCreatedAt).toISOString() };
      break;
    case 'notify':
      if (!state.notifications![id]) state.notifications![id] = { id, leadId: lead.id, runId: record.id, nodeId: effect.nodeId,
        recipient: config.recipient === '{{owner}}' ? lead.owner : config.recipient || lead.owner,
        title: template(config.subject || 'Бизнес-процесс', state, record), text: template(config.message, state, record), createdAt: now, read: false };
      break;
  }
}

/** Runs inside the workspace transaction, before the store writes its next revision. */
export function reconcileAutomations(before: HrmState, state: HrmState, detectChanges = true) {
  const runs = state.runs ??= {};
  const tasks = state.tasks ??= {};
  const notifications = state.notifications ??= {};
  if (detectChanges) for (const lead of Object.values(state.leads)) {
    if (!before.leads[lead.id]) initializeCustomDefaults(state, lead);
  }
  const events = detectChanges ? domainChanges(before, state) : [];
  const funnels = new Map(state.funnels.map(funnel => [funnel.id, funnel]));
  if (detectChanges) {
    const activated = new Set(before.funnels.filter(old => {
      const current = funnels.get(old.id);
      return (old.draft || old.archived) && current && !current.draft && !current.archived;
    }).map(funnel => funnel.id));
    const at = new Date().toISOString();
    for (const lead of Object.values(state.leads)) {
      if (!lead.automationOnActivation || !activated.has(lead.funnelId)) continue;
      delete lead.automationOnActivation;
      if (lead.active && !lead.technical) events.push(created(lead.id, at, { source: 'manual' }));
    }
  }

  const catalogs = new Map<string, { fields: ProcessField[]; stageIds: string[]; required: ReturnType<typeof requiredFields> }>();
  function catalog(funnel: HrmState['funnels'][number]) {
    let metadata = catalogs.get(funnel.id);
    if (!metadata) {
      metadata = { fields: processFields(state, funnel.id), stageIds: funnel.stages.map(stage => stage.id), required: requiredFields(state, funnel) };
      catalogs.set(funnel.id, metadata);
    }
    return metadata;
  }

  const ready = new Set<string>();
  const activeByLead = new Map<number, Set<ProcessRun>>();
  const eventsByRun = new Map<string, SimulationEvent[]>();
  const handledTriggers = new Set<string>();
  const conditionEntryStarts = new Set<string>();
  const candidateSteps = new Map<number, number>();

  function queue(record: ProcessRun) {
    if (record.simulation.status !== 'running' && record.simulation.status !== 'waiting') return;
    ready.add(record.id);
    let active = activeByLead.get(record.leadId);
    if (!active) activeByLead.set(record.leadId, active = new Set());
    active.add(record);
  }

  function markError(record: ProcessRun, message: string, nodeId = record.simulation.activeNodeId ?? '') {
    const run = record.simulation;
    run.status = 'error';
    run.queue = [];
    run.pending = [];
    run.log.push({ step: run.log.length + 1, nodeId, message, time: Date.now(), lead: structuredClone(run.lead) });
    activeByLead.get(record.leadId)?.delete(record);
  }

  function handleEvent({ leadId, event }: DomainChange) {
    const lead = state.leads[leadId];
    if (!lead?.active || lead.technical) return;
    const funnel = funnels.get(lead.funnelId);
    if (!funnel || funnel.archived || funnel.draft) return;
    const active = activeByLead.get(leadId);
    for (const record of active ?? []) {
      const waitingForEvent = record.simulation.pending.some(item => item.kind === 'event' && item.event === event.kind);
      if (waitingForEvent) {
        const incoming = eventsByRun.get(record.id) ?? [];
        incoming.push(event);
        eventsByRun.set(record.id, incoming);
      }
      queue(record);
    }

    const published = (funnel.automations ?? []).flatMap(item => item.published ? [item.published] : []);
    if (!published.length) return;
    const { fields, stageIds, required } = catalog(funnel);
    for (const process of published) {
      if (!matches(process, event, lead, fields)) continue;
      const root = entryNodes(process)[0];
      const triggerKey = JSON.stringify([lead.candidateId, funnel.id, process.id, event.kind, event.field, event.fromStageId, event.toStageId, event.newValue]);
      if (event.source === 'automation' && handledTriggers.has(triggerKey)) {
        const source = runs[event.sourceRunId ?? ''];
        if (source) markError(source, `Обнаружен цикл автоматизаций: повторный запуск «${process.name}» для того же изменения. Цепочка остановлена.`, event.sourceNodeId);
        continue;
      }
      if ((root.kind === 'lead' || root.kind === 'automation' && root.config.triggerMode)
        && [...active ?? []].some(run => run.automationId === process.id)) continue;
      const conditionOnly = root.kind === 'lead' && !root.config.activation;
      const conditionKey = `${leadId}:${process.id}`;
      if (conditionOnly && conditionEntryStarts.has(conditionKey)) continue;
      if (conditionOnly) conditionEntryStarts.add(conditionKey);
      handledTriggers.add(triggerKey);
      const id = crypto.randomUUID();
      const context = leadContext(state, lead, fields);
      const record = { id, leadId, funnelId: lead.funnelId, automationId: process.id, createdAt: event.at };
      try {
        const run = startSimulation(process, context, event, stageIds, { stages: funnel.stages, fields, required });
        run.log.push({ step: 1, nodeId: root.id, message: `Запуск «${process.name}» · лид №${leadId} · участие ${leadId} · ${event.kind}`, time: Date.now(), lead: structuredClone(run.lead) });
        runs[id] = { ...record, simulation: packRun(run) };
        queue(runs[id]);
      } catch (error) {
        // An invalid published scheme should leave the lead and its creation intact.
        runs[id] = { ...record, simulation: {
          process: structuredClone(process), stageIds: [], context: {}, stageVisit: 0, fired: [], status: 'error',
          lead: context, initialLead: context, event, queue: [], pending: [], arrivals: {}, sequence: 0,
          clock: Date.now(), traversedEdges: [], completedNodes: [],
          log: [{ step: 1, nodeId: root.id, message: String(error), time: Date.now(), lead: context }],
        } };
      }
    }
  }

  function advance(record: ProcessRun) {
    const incoming = eventsByRun.get(record.id) ?? [];
    eventsByRun.delete(record.id);
    let run = unpackRun(record);
    run.clock = Date.now();
    const lead = state.leads[record.leadId];
    const funnel = lead && funnels.get(lead.funnelId);
    try {
      if (!lead?.active || lead.technical || !funnel || funnel.archived) {
        run.status = 'stopped';
        run.queue = [];
        run.pending = [];
        run.log.push({ step: run.log.length + 1, nodeId: run.activeNodeId ?? '', message: 'Участие закрыто. Выполнение остановлено.', time: run.clock, lead: run.lead });
        return;
      }
      const { fields, stageIds, required } = catalog(funnel);
      Object.assign(run.context, { fields, stages: funnel.stages, stageGraph: funnel.graph, required });
      run.stageIds = stageIds;
      const issues = validateAutomation(run.process, stageIds, fields);
      if (issues.length) throw new Error(issues.map(issue => issue.message).join(' '));
      for (const pending of run.pending) {
        const node = run.process.nodes.find(item => item.id === pending.nodeId);
        if (pending.kind === 'field' && node) pending.message = fieldWaitDescription(node.config, fields.find(field => field.value === node.config.field));
      }
      for (const field of fields) if (field.value !== 'stage') run = updateSimulationField(run, field.value, fieldValue(state, lead, field));
      run = updateSimulationStage(run, lead.stageId);
      for (const pending of [...run.pending]) {
        const node = run.process.nodes.find(item => item.id === pending.nodeId);
        if (pending.kind === 'task' && tasks[`${record.id}:${pending.id}`]?.status === 'completed') run = resumePending(run, pending.id, 'continue');
        if (pending.kind === 'duration' && pending.due !== undefined && pending.due <= run.clock) run = resumePending(run, pending.id, 'continue');
        if (pending.kind === 'event' && incoming.some(event => pending.event === event.kind && (!node?.config.field || node.config.field === event.field))) run = resumePending(run, pending.id, 'continue');
      }
      if (run.status !== 'running') return;
      const steps = (candidateSteps.get(lead.candidateId) ?? 0) + 1;
      candidateSteps.set(lead.candidateId, steps);
      if (steps > 500) throw new Error('Превышен лимит шагов кандидата. Проверьте взаимные изменения в автоматизациях.');
      const effectCount = run.effects?.length ?? 0;
      run = stepSimulation(run);
      for (const effect of (run.effects ?? []).slice(effectCount)) {
        const changesLead = effect.config.action === 'assign-owner' || effect.config.action === 'stage-transition' || effect.config.action === 'set-field';
        const previous = changesLead ? observeLead(state, lead, fields) : undefined;
        const result = applyEffect(state, record, effect);
        const at = new Date().toISOString();
        const origin = { source: 'automation', sourceRunId: record.id, sourceNodeId: effect.nodeId } as const;
        if (previous) events.push(...compareLead(state, lead, previous, fields, at, origin));
        if (result?.leadId !== undefined) {
          const target = state.leads[result.leadId];
          const targetFunnel = state.funnels.find(item => item.id === target.funnelId)!;
          funnels.set(targetFunnel.id, targetFunnel);
          events.push(created(target.id, at, origin));
          for (const oldRun of activeByLead.get(lead.id) ?? []) if (oldRun.id !== record.id) queue(oldRun);
        }
        if (result?.runId) queue(runs[result.runId]);
        const task = tasks[`${record.id}:${effect.id}`], notification = notifications[`${record.id}:${effect.id}`];
        if (task || notification) run.log.push({
          step: run.log.length + 1, nodeId: effect.nodeId, time: run.clock, lead: structuredClone(run.lead),
          message: task ? `Задача «${task.title}» сохранена. Исполнитель: ${task.assignee}.`
            : `Уведомление «${notification!.title}» отправлено ${notification!.recipient}: ${notification!.text}`,
        });
      }
    } catch (error) {
      run.status = 'error';
      run.queue = [];
      run.pending = [];
      run.log.push({ step: run.log.length + 1, nodeId: run.activeNodeId ?? '', message: error instanceof Error ? error.message : String(error), time: Date.now(), lead: run.lead });
    } finally {
      record.simulation = packRun(run);
      if (run.status === 'running') queue(record);
      else if (run.status !== 'waiting') activeByLead.get(record.leadId)?.delete(record);
    }
  }

  for (const record of Object.values(runs)) queue(record);
  let eventIndex = 0;
  while (eventIndex < events.length || ready.size) {
    if (eventIndex < events.length) handleEvent(events[eventIndex++]);
    const id = ready.values().next().value;
    if (id === undefined) continue;
    ready.delete(id);
    const record = runs[id];
    if (record.simulation.status === 'running' || record.simulation.status === 'waiting') advance(record);
  }
}
export function completeTask(state: HrmState, id: string) {
  const task = state.tasks?.[id];
  if (!task) throw new Error('Задача не найдена.');
  if (!state.leads[task.leadId]?.active) throw new Error('Участие закрыто.');
  if (task.status === 'completed') return;
  task.status = 'completed'; task.completedAt = new Date().toISOString();
}
