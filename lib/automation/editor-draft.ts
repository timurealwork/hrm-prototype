import { entryNodes, executionKind, type Automation, type ActionConfig, type NodeActivation } from './model.ts';

/** Adapt editable copies only. Never fold nodes or alter published/run snapshots. */
export function editorDraft(source: Automation): Automation {
  const copy = structuredClone(source);
  const entry = entryNodes(copy)[0];
  if (entry) copy.entryNodeId = entry.id;
  for (const node of copy.nodes) {
    if (['lead-created', 'field-changed', 'stage-changed'].includes(node.kind)) {
      const activation: NodeActivation = { ...node.config, event: node.kind as NodeActivation['event'], fieldMode: 'changed' };
      node.kind = 'lead';
      node.inputs = node.id === copy.entryNodeId ? [] : undefined;
      node.config = { standard: true, activation, groupMode: 'first', fallbackEnabled: false, onNoMatch: 'else', groups: [{ id: `${node.id}:group`, title: 'Далее', actions: [], outputId: 'next' }] };
      continue;
    }
    if (node.inputs || node.outputs || executionKind(node.kind) !== 'action' && node.kind !== 'stage-transition') continue;
    const action = { ...node.config, id: `${node.id}:action`, action: node.kind === 'stage-transition' ? 'stage-transition' : node.config.action } as ActionConfig;
    if (action.action === 'notify') {
      action.recipient ||= '{{owner}}'; action.subject ||= node.title; action.message ||= action.subject;
    }
    if (action.action === 'task') {
      action.subject ||= action.message || node.title; action.owner ||= '{{owner}}'; action.creator ||= '{{owner}}';
    }
    node.kind = 'lead';
    node.config = { standard: true, groupMode: 'first', fallbackEnabled: false, onNoMatch: 'else', groups: [{ id: `${node.id}:group`, title: 'Далее', actions: [action], outputId: 'next' }] };
  }
  return copy;
}
