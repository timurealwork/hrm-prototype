import { actionOptions, blockCatalog, createNode, entryNodes, fields, newLeadGroup, type Automation, type AutomationNode, type BlockKind, type ConditionGroup, type LeadGroup, type NodeActivation, type ProcessField, type SimulationEvent } from './model.ts';
import { matchesFieldActivation } from './field-activation.ts';

export const activationOptions = [
  { value: 'lead-created', label: 'Создан лид' },
  { value: 'field-changed', label: 'Изменено поле' },
  { value: 'stage-changed', label: 'Смена этапа' },
];
export const presetKinds = ['lead', ...activationOptions.map(item => item.value), ...actionOptions.map(item => item.value)] as BlockKind[];

/** Library clicks and canvas drops use the same preset configuration. */
export function createPreset(kind: BlockKind, position: AutomationNode['position'], process: Automation): AutomationNode {
  if (!presetKinds.includes(kind)) return createNode(kind, position);
  const source = createNode(kind, position);
  const group = { ...newLeadGroup(), title: 'Далее', outputId: 'next' };
  const isEvent = activationOptions.some(option => option.value === kind);
  if (!isEvent && kind !== 'lead') group.actions = [{ ...source.config, id: crypto.randomUUID(), action: kind as typeof group.actions[number]['action'],
    ...(kind === 'notify' ? { recipient: '{{owner}}' } : kind === 'task' ? { owner: '{{owner}}', creator: '{{owner}}', waitForTask: true } : {}),
  }];
  return {
    ...source, kind: 'lead', title: blockCatalog[kind].title,
    inputs: !entryNodes(process).length ? [] : undefined,
    config: {
      standard: true, groupMode: 'first', groups: [group], onNoMatch: 'else', fallbackEnabled: false,
      ...(isEvent ? { activation: { event: kind as NodeActivation['event'], ...(kind === 'field-changed' ? { fieldCondition: { op: '' as const } } : {}) } } : {}),
    },
  };
}

function watchConditions(group: ConditionGroup | undefined, watched: Set<string>) {
  for (const child of group?.children ?? []) {
    if (child.type === 'group') watchConditions(child, watched);
    else if (child.field) watched.add(child.field);
  }
}

/** Fields read by a universal node's group conditions, including nested groups. */
export function conditionFields(groups: LeadGroup[] | undefined): Set<string> {
  const watched = new Set<string>();
  for (const group of groups ?? []) watchConditions(group.condition, watched);
  return watched;
}

/** Condition-only entry has no activation. It starts when the lead appears and when a referenced field or stage changes. */
export function conditionEntryMatches(groups: LeadGroup[] | undefined, event: SimulationEvent): boolean {
  const watched = conditionFields(groups);
  if (!watched.size) return false;
  if (event.kind === 'lead-created') return true;
  if (event.kind === 'field-changed') return watched.has(event.field);
  if (event.kind === 'stage-changed') return watched.has('stage');
  return false;
}

export function eventMatchesActivation(activation: NodeActivation, event: SimulationEvent, processFields: readonly ProcessField[] = fields): boolean {
  if (activation.event === 'field-changed' && activation.fieldCondition) {
    if (event.kind !== 'field-changed' || event.field !== activation.field || event.field === 'stage') return false;
    const field = processFields.find(item => item.value === activation.field);
    return !!field && matchesFieldActivation(activation, event, field);
  }
  if (activation.event === 'field-changed' && activation.fieldMode === 'filled')
    return event.kind === 'lead-created' || event.kind === 'field-changed' && event.field === activation.field;
  return activation.event === event.kind
    && (activation.event !== 'field-changed' || event.field === activation.field)
    && (!activation.fromStageId || activation.fromStageId === event.fromStageId)
    && (!activation.stageId || activation.stageId === event.toStageId);
}
