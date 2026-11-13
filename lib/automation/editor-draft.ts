import { executionKind, type Automation, type ActionConfig } from './model.ts';
import { autoLayout } from './demo.ts';

/** Upgrade only the editable draft. Published versions and running snapshots stay intact. */
export function editorDraft(source: Automation): Automation {
  const copy = structuredClone(source);
  let converted = false;
  for (const node of copy.nodes) {
    if (node.inputs || node.outputs) continue;
    if (executionKind(node.kind) !== 'action' && node.kind !== 'stage-transition') continue;
    const action = { ...node.config, id: `${node.id}:action`, action: node.kind === 'stage-transition' ? 'stage-transition' : node.config.action } as ActionConfig;
    if (action.action === 'notify') {
      action.recipient ||= '{{owner}}';
      action.subject ||= node.title;
      action.message ||= action.subject;
    }
    if (action.action === 'task') {
      action.subject ||= action.message || node.title;
      action.owner ||= '{{owner}}';
      action.creator ||= '{{owner}}';
    }
    node.kind = 'lead';
    node.config = { groupMode: 'first', fallbackEnabled: false, groups: [{ id: `${node.id}:group`, title: 'Далее', actions: [action], outputId: 'next' }] };
    converted = true;
  }
  // Fold linear action chains into one Lead node; keep parallel branches distinct.
  for (const node of copy.nodes) {
    if (node.inputs || node.outputs || node.kind !== 'lead' || node.config.groups?.length !== 1 || node.config.fallbackEnabled !== false) continue;
    while (true) {
      const outgoing = copy.edges.filter(edge => edge.source === node.id);
      if (outgoing.length !== 1) break;
      const next = copy.nodes.find(item => item.id === outgoing[0].target);
      if (!next || next.inputs || next.outputs || next.id === node.id || next.kind !== 'lead' || next.config.groups?.length !== 1 || next.config.groups[0].condition || next.config.fallbackEnabled !== false || copy.edges.filter(edge => edge.target === next.id).length !== 1) break;
      node.config.groups[0].actions.push(...next.config.groups[0].actions);
      node.title = 'Лид';
      copy.edges = copy.edges.filter(edge => edge.id !== outgoing[0].id).map(edge => edge.source === next.id ? { ...edge, source: node.id } : edge);
      copy.nodes = copy.nodes.filter(item => item.id !== next.id);
    }
  }
  return converted ? { ...autoLayout(copy), viewport: { x: 320, y: 140, zoom: 0.8 } } : copy;
}
