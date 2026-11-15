import { defaultOutputPorts, hasOutputBranches, inputPorts, ports, type AutomationEdge, type AutomationNode, type Port } from './model.ts';

export type PortDirection = 'input' | 'output';

export function portLabel(direction: PortDirection, index: number): string {
  return `${direction === 'input' ? 'Вход' : 'Выход'} ${index + 1}`;
}

export function canAddPort(node: AutomationNode, direction: PortDirection): boolean {
  return direction === 'input'
    ? !['start', 'lead-created', 'field-changed', 'stage-changed'].includes(node.kind) && inputPorts(node).length > 0
    : node.kind !== 'end';
}

export function addNodePort(node: AutomationNode, direction: PortDirection): AutomationNode {
  if (!canAddPort(node, direction)) return node;
  const list = direction === 'input' ? inputPorts(node) : ports(node);
  const port: Port = { id: crypto.randomUUID(), title: portLabel(direction, list.length) };
  if (direction === 'output' && hasOutputBranches(node)) {
    port.branch = defaultOutputPorts(node)[0]?.id;
  }
  return { ...node, [direction === 'input' ? 'inputs' : 'outputs']: [...list, port] };
}

export function canRemovePort(node: AutomationNode, direction: PortDirection, portId: string): boolean {
  const list = direction === 'input' ? inputPorts(node) : ports(node);
  const minimum = (direction === 'input' && node.kind === 'parallel-join') || (direction === 'output' && node.kind === 'parallel-split') ? 2 : 1;
  if (list.length <= minimum) return false;
  return direction !== 'output' || !hasOutputBranches(node) || !defaultOutputPorts(node).some(port => port.id === portId);
}

/** Remove extra output routes atomically when their condition/group is deleted. */
export function reconcilePortBranches(node: AutomationNode, edges: AutomationEdge[]): { node: AutomationNode; edges: AutomationEdge[] } {
  if (!hasOutputBranches(node) || !node.outputs) return { node, edges };
  const branches = new Set(defaultOutputPorts(node).map(port => port.id));
  const removed = new Set(node.outputs.filter(port => !branches.has(port.branch ?? port.id)).map(port => port.id));
  return {
    node: { ...node, outputs: node.outputs.filter(port => !removed.has(port.id)) },
    edges: edges.filter(edge => edge.source !== node.id || !removed.has(edge.branch)),
  };
}
