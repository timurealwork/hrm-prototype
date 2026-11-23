import type { HrmState, LeadRecord, ProcessRun } from '../hrm/model.ts';
import { initializeCustomDefaults, processFields, readField, formatFieldValue, present, validateFieldValue } from '../hrm/custom-fields.ts';
import { importProjection, setField } from '../hrm/commands.ts';
import { projectLead } from '../hrm/selectors.ts';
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
  return funnel.bindings.filter(binding => binding.enabled && binding.required).map(({ fieldId, fromStageId }) => {
    const definition = state.definitions[fieldId];
    return { field: definition?.source === 'custom' ? fieldId : definition?.key ?? fieldId, fromStageId };
  });
}
function leadContext(state: HrmState, lead: LeadRecord): TestLead {
  return { id: String(lead.id), name: String(readField(state, lead, 'name') ?? ''), stageId: lead.stageId,
    fields: Object.fromEntries(processFields(state, lead.funnelId).map(field => [field.value, readField(state, lead, field.value)])), tasks: [], notifications: [] };
}
export function domainChanges(before: HrmState, after: HrmState, origin: Pick<SimulationEvent, 'source' | 'sourceRunId' | 'sourceNodeId'> = { source: 'manual' }): { leadId: number; event: SimulationEvent }[] {
  const result: { leadId: number; event: SimulationEvent }[] = [];
  const fieldsByFunnel = new Map<string, ReturnType<typeof processFields>>();
  const at = new Date().toISOString();
  for (const lead of Object.values(after.leads)) {
    if (!lead.active || lead.technical) continue;
    const old = before.leads[lead.id];
    if (!old) { result.push({ leadId: lead.id, event: { kind: 'lead-created', field: '', at, ...origin } }); continue; }
    if (lead.stageId && old.stageId !== lead.stageId) result.push({ leadId: lead.id, event: { kind: 'stage-changed', field: 'stage', at, fromStageId: old.stageId, toStageId: lead.stageId, ...origin } });
    if (!old.active) continue;
    let fields = fieldsByFunnel.get(lead.funnelId);
    if (!fields) {
      fields = processFields(after, lead.funnelId).filter(field => field.value !== 'stage');
      fieldsByFunnel.set(lead.funnelId, fields);
    }
    for (const field of fields) {
      const oldValue = readField(before, old, field.value), newValue = readField(after, lead, field.value);
      if (!sameFieldValue(oldValue, newValue, field)) {
        result.push({ leadId: lead.id, event: { kind: 'field-changed', field: field.value, at, oldValue: structuredClone(oldValue), newValue: structuredClone(newValue), ...origin } });
        if (present(newValue)) result.push({ leadId: lead.id, event: { kind: 'field-filled', field: field.value, at, oldValue: structuredClone(oldValue), newValue: structuredClone(newValue), ...origin } });
      }
    }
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
function applyEffect(state: HrmState, record: ProcessRun, effect: RuntimeEffect) {
  const lead = state.leads[record.leadId]; const config = effect.config;
  const id = `${record.id}:${effect.id}`; const now = new Date().toISOString();
  if (config.finishMode === 'funnel') {
    addCandidateToFunnel(state, lead.candidateId, config.targetFunnelId!, { confirmed: true, stageId: config.targetStageId, expectedSourceLeadId: lead.id, expectedSourceStageId: lead.stageId, comment: `Автоматизация «${record.simulation.process.name}»` });
    return;
  }
  if (config.finishMode === 'process') {
    const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
    const process = funnel.automations?.find(item => item.id === config.targetProcessId)?.published;
    if (!process || process.id === record.automationId) throw new Error('Целевой процесс не опубликован или совпадает с текущим.');
    const transferPath = record.simulation.context.transferPath ?? [record.automationId];
    if (transferPath.includes(process.id)) throw new Error('Обнаружен цикл передачи между процессами.');
    const run = startSimulation(process, leadContext(state, lead), { kind: 'lead-created', field: '', at: now, source: 'automation', sourceRunId: record.id, sourceNodeId: effect.nodeId }, funnel.stages.map(stage => stage.id), { transferred: true, transferPath: [...transferPath, process.id], stages: funnel.stages, fields: processFields(state, lead.funnelId), required: requiredFields(state, funnel) });
    state.runs![id] = { id, leadId: lead.id, funnelId: lead.funnelId, automationId: process.id, createdAt: now, simulation: packRun(run) };
    return;
  }
  switch (config.action) {
    case 'assign-owner': {
      const result = applyLeadAction(state, { kind: 'owner', ids: [lead.id], value: config.owner!, comment: '' });
      if (result.failures.length) throw new Error(result.failures.join(' '));
      break;
    }
    case 'stage-transition': {
      if (!config.stageId) throw new Error('Целевой этап отсутствует.');
      const result = applyLeadAction(state, { kind: 'stage', ids: [lead.id], value: config.stageId, comment: '' });
      if (result.failures.length) throw new Error(result.failures.join(' '));
      break;
    }
    case 'set-field': {
      if (config.field === 'stage') { applyEffect(state, record, { ...effect, config: { ...config, action: 'stage-transition', stageId: config.value } }); break; }
      if (config.field === 'owner') { applyEffect(state, record, { ...effect, config: { ...config, action: 'assign-owner', owner: config.value } }); break; }
      const def = state.definitions[config.field!] ?? Object.values(state.definitions).find(item => item.key === config.field);
      if (!def || def.retired) throw new Error('Поле действия удалено или недоступно.');
      const value = config.typedValue !== undefined ? config.typedValue : def.type === 'number' ? Number(config.value) : config.value ?? '';
      const error = validateFieldValue(def, value, false); if (error) throw new Error(error);
      if (def.source === 'custom') setField(state, lead.id, def.id, value);
      else importProjection(state, { ...projectLead(state, lead), [def.key]: value });
      break;
    }
    case 'task':
      if (!state.tasks![id]) state.tasks![id] = { id, leadId: lead.id, runId: record.id, nodeId: effect.nodeId,
        title: template(config.subject || config.message, state, record), description: template(config.message, state, record),
        creator: config.creator && config.creator !== '{{owner}}' ? config.creator : lead.owner, assignee: config.owner && config.owner !== '{{owner}}' ? config.owner : lead.owner, startsAt: config.startsAt, endsAt: config.endsAt,
        deadline: config.deadline, important: !!config.important, allowDeadlineChange: !!config.allowDeadlineChange,
        plannedMinutes: config.plannedMinutes ?? 0, tags: (config.tags ?? []).map(tag => tag.trim()).filter(Boolean), status: 'open', createdAt: now };
      break;
    case 'notify':
      if (!state.notifications![id]) state.notifications![id] = { id, leadId: lead.id, runId: record.id, nodeId: effect.nodeId,
        recipient: config.recipient === '{{owner}}' ? lead.owner : config.recipient || lead.owner,
        title: template(config.subject || 'Бизнес-процесс', state, record), text: template(config.message, state, record), createdAt: now, read: false };
      break;
  }
}

/** Runs inside the existing workspace transaction, before its one atomic localStorage write. */
export function reconcileAutomations(before: HrmState, state: HrmState, detectChanges = true) {
  state.runs ??= {}; state.tasks ??= {}; state.notifications ??= {};
  if (detectChanges) for (const lead of Object.values(state.leads)) if (!before.leads[lead.id]) initializeCustomDefaults(state, lead);
  const events = detectChanges ? domainChanges(before, state) : [];
  let iterations = 0;
  // One synchronous transaction is one causal chain. Repeating the same trigger
  // and value in that chain is a cycle, while a later user transaction is a new event.
  const handledTriggers = new Set<string>();
  const conditionEntryStarts = new Set<string>();
  let advance = true;
  while ((events.length || advance) && iterations++ < 500) {
    advance = false;
    const change = events.shift();
    if (change) {
      const lead = state.leads[change.leadId];
      const funnel = state.funnels.find(item => item.id === lead.funnelId);
      const eventFields = funnel?.automations?.length ? processFields(state, lead.funnelId) : [];
      if (lead.active && !funnel?.archived) for (const saved of funnel?.automations ?? []) {
        const process = saved.published;
        if (!process || !matches(process, change.event, lead, eventFields)) continue;
        const triggerKey = JSON.stringify([lead.id, process.id, change.event.kind, change.event.field, change.event.fromStageId, change.event.toStageId, change.event.newValue]);
        if (change.event.source === 'automation' && handledTriggers.has(triggerKey)) {
          const source = state.runs[change.event.sourceRunId ?? ''];
          if (source) {
            source.simulation.status = 'error'; source.simulation.queue = []; source.simulation.pending = [];
            source.simulation.log.push({ step: source.simulation.log.length + 1, nodeId: change.event.sourceNodeId ?? '', message: `Обнаружен цикл автоматизаций: повторный запуск «${process.name}» для того же изменения. Цепочка остановлена.`, time: Date.now(), lead: structuredClone(source.simulation.lead) });
          }
          continue;
        }
        if ((entryNodes(process)[0]?.kind === 'lead' || entryNodes(process)[0]?.kind === 'automation' && entryNodes(process)[0].config.triggerMode) && Object.values(state.runs).some(run => run.leadId === lead.id && run.automationId === process.id && ['running', 'waiting'].includes(run.simulation.status))) continue;
        const conditionRoot = entryNodes(process)[0];
        const conditionOnly = conditionRoot?.kind === 'lead' && !conditionRoot.config.activation;
        const conditionKey = `${lead.id}:${process.id}`;
        if (conditionOnly && conditionEntryStarts.has(conditionKey)) continue;
        if (conditionOnly) conditionEntryStarts.add(conditionKey);
        handledTriggers.add(triggerKey);
        const id = crypto.randomUUID();
        try {
          const run = startSimulation(process, leadContext(state, lead), change.event, funnel!.stages.map(stage => stage.id), { stages: funnel!.stages, fields: eventFields, required: requiredFields(state, funnel!) });
          run.log.push({ step: 1, nodeId: entryNodes(process)[0].id, message: `Запуск «${process.name}» · лид №${lead.id} · участие ${lead.id} · ${change.event.kind}`, time: Date.now(), lead: structuredClone(run.lead) });
          state.runs[id] = { id, leadId: lead.id, funnelId: lead.funnelId, automationId: process.id, createdAt: change.event.at, simulation: packRun(run) };
        } catch (error) {
          // A changed definition cannot roll back a valid lead creation.
          const root = entryNodes(process)[0];
          const context = leadContext(state, lead);
          state.runs[id] = { id, leadId: lead.id, funnelId: lead.funnelId, automationId: process.id, createdAt: change.event.at, simulation: { process: structuredClone(process), stageIds: [], context: {}, stageVisit: 0, fired: [], status: 'error', lead: context, initialLead: context, event: change.event, queue: [], pending: [], arrivals: {}, sequence: 0, clock: Date.now(), traversedEdges: [], completedNodes: [], log: [{ step: 1, nodeId: root?.id ?? '', message: String(error), time: Date.now(), lead: context }] } };
        }
      }
    }
    for (const record of Object.values(state.runs)) {
      if (record.simulation.status !== 'running' && record.simulation.status !== 'waiting') continue;
      let run = unpackRun(record);
      run.clock = Date.now();
      const lead = state.leads[record.leadId];
      try {
        if (!lead?.active || lead.technical) { run.status = 'stopped'; run.queue = []; run.pending = []; run.log.push({ step: run.log.length + 1, nodeId: run.activeNodeId ?? '', message: 'Участие закрыто. Выполнение остановлено.', time: Date.now(), lead: run.lead }); record.simulation = packRun(run); continue; }
        const funnel = state.funnels.find(item => item.id === lead.funnelId)!;
        const currentFields = processFields(state, lead.funnelId);
        run.context.fields = currentFields;
        run.context.stages = funnel.stages;
        run.context.stageGraph = funnel.graph;
        run.context.required = requiredFields(state, funnel);
        run.stageIds = funnel.stages.map(stage => stage.id);
        const issues = validateAutomation(run.process, run.stageIds, currentFields);
        if (issues.length) throw new Error(issues.map(issue => issue.message).join(' '));
        for (const pending of run.pending) {
          const node = run.process.nodes.find(node => node.id === pending.nodeId);
          if (pending.kind === 'field' && node) pending.message = fieldWaitDescription(node.config, currentFields.find(field => field.value === node.config.field));
        }
        for (const field of currentFields) if (field.value !== 'stage') run = updateSimulationField(run, field.value, readField(state, lead, field.value));
        run = updateSimulationStage(run, lead.stageId);
        for (const pending of [...run.pending]) {
          const node = run.process.nodes.find(node => node.id === pending.nodeId);
          if (pending.kind === 'task' && state.tasks[`${record.id}:${pending.id}`]?.status === 'completed') run = resumePending(run, pending.id, 'continue');
          if (pending.kind === 'duration' && pending.due! <= Date.now()) run = resumePending(run, pending.id, 'continue');
          if (pending.kind === 'event' && change?.leadId === lead.id && pending.event === change.event.kind && (!node?.config.field || node.config.field === change.event.field)) run = resumePending(run, pending.id, 'continue');
        }
        if (run.status === 'running') {
          const effectCount = run.effects?.length ?? 0;
          run = stepSimulation(run);
          for (const effect of (run.effects ?? []).slice(effectCount)) {
            const previous = structuredClone(state);
            applyEffect(state, record, effect);
            const task = state.tasks[`${record.id}:${effect.id}`];
            const notification = state.notifications[`${record.id}:${effect.id}`];
            if (task || notification) run.log.push({ step: run.log.length + 1, nodeId: effect.nodeId, message: task ? `Задача «${task.title}» сохранена. Исполнитель: ${task.assignee}.` : `Уведомление «${notification!.title}» отправлено ${notification!.recipient}: ${notification!.text}`, time: Date.now(), lead: structuredClone(run.lead) });
            events.push(...domainChanges(previous, state, { source: 'automation', sourceRunId: record.id, sourceNodeId: effect.nodeId }));
          }
          advance = true;
        }
      } catch (error) {
        run.status = 'error'; run.queue = [];
        run.log.push({ step: run.log.length + 1, nodeId: run.activeNodeId ?? '', message: error instanceof Error ? error.message : String(error), time: Date.now(), lead: run.lead });
      }
      record.simulation = packRun(run);
    }
  }
  if (iterations >= 500) for (const record of Object.values(state.runs)) if (record.simulation.status === 'running') {
    record.simulation.status = 'error'; record.simulation.queue = [];
    record.simulation.log.push({ step: record.simulation.log.length + 1, nodeId: record.simulation.activeNodeId ?? '', message: 'Превышен лимит обработки событий. Проверьте взаимные изменения полей процессами.', time: Date.now(), lead: record.simulation.lead });
  }
}
export function completeTask(state: HrmState, id: string) {
  const task = state.tasks?.[id];
  if (!task) throw new Error('Задача не найдена.');
  if (!state.leads[task.leadId]?.active) throw new Error('Участие закрыто.');
  if (task.status === 'completed') return;
  task.status = 'completed'; task.completedAt = new Date().toISOString();
}
