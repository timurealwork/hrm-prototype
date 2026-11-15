import { actionOptions, blockCatalog, createNode, entryNodes, newLeadGroup, type Automation, type AutomationNode, type BlockKind, type NodeActivation, type SimulationEvent } from './model.ts';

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
    ...source, kind: 'lead', title: kind === 'lead' ? 'Блок процесса' : blockCatalog[kind].title,
    inputs: !entryNodes(process).length ? [] : undefined,
    config: {
      standard: true, groupMode: 'first', groups: [group], onNoMatch: 'else', fallbackEnabled: false,
      ...(isEvent ? { activation: { event: kind as NodeActivation['event'], ...(kind === 'field-changed' ? { fieldMode: 'filled' as const } : {}) } } : {}),
    },
  };
}

export function eventMatchesActivation(activation: NodeActivation, event: SimulationEvent): boolean {
  if (activation.event === 'field-changed' && activation.fieldMode === 'filled')
    return event.kind === 'lead-created' || event.kind === 'field-changed' && event.field === activation.field;
  return activation.event === event.kind
    && (activation.event !== 'field-changed' || event.field === activation.field)
    && (!activation.fromStageId || activation.fromStageId === event.fromStageId)
    && (!activation.stageId || activation.stageId === event.toStageId);
}
