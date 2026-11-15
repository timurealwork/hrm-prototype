import type { Automation, ConditionGroup } from './model.ts';

export function cloneAutomation(source: Automation, stageIds?: Map<string, string>, fieldIds?: Map<string, string>): Automation {
  const copy = structuredClone(source);
  delete copy.published;
  delete copy.publishedAt;
  const ids = new Map(copy.nodes.map((node) => [node.id, crypto.randomUUID()]));
  copy.id = crypto.randomUUID();
  if (copy.entryNodeId) copy.entryNodeId = ids.get(copy.entryNodeId);
  const field = (id: string | undefined) => id ? fieldIds?.get(id) ?? id : id;
  const template = (text: string | undefined) => text?.replace(/\{\{([^}]+)\}\}/g, (_, id: string) => `{{${field(id)}}}`);
  if (copy.sourceStageId && stageIds)
    copy.sourceStageId = stageIds.get(copy.sourceStageId) ?? copy.sourceStageId;
  function remapGroup(group: ConditionGroup): ConditionGroup {
    return {
      ...group,
      children: group.children.map((child) =>
        child.type === 'group'
          ? remapGroup(child)
          : {
              ...child,
              field: field(child.field)!,
              value: child.field === 'stage'
                ? ['in', 'notin'].includes(child.operator)
                  ? child.value.split(',').map(value => stageIds?.get(value.trim()) ?? value.trim()).join(',')
                  : stageIds?.get(child.value) ?? child.value
                : child.value,
            },
      ),
    };
  }
  copy.nodes = copy.nodes.map((node) => ({
    ...node,
    id: ids.get(node.id)!,
    config: {
      ...node.config,
      activation: node.config.activation ? { ...node.config.activation,
        field: field(node.config.activation.field),
        fromStageId: node.config.activation.fromStageId ? stageIds?.get(node.config.activation.fromStageId) ?? node.config.activation.fromStageId : undefined,
        stageId: node.config.activation.stageId ? stageIds?.get(node.config.activation.stageId) ?? node.config.activation.stageId : undefined,
      } : undefined,
      field: field(node.config.field),
      message: template(node.config.message),
      subject: template(node.config.subject),
      triggers: node.config.triggers?.map(trigger => ({ ...trigger, field: field(trigger.field),
        fromStageId: trigger.fromStageId ? stageIds?.get(trigger.fromStageId) ?? trigger.fromStageId : undefined,
        stageId: trigger.stageId ? stageIds?.get(trigger.stageId) ?? trigger.stageId : undefined,
      })),
      groups: node.config.groups?.map(group => ({
        ...group,
        condition: group.condition ? remapGroup(group.condition) : undefined,
        actions: group.actions.map(action => ({ ...action, field: field(action.field), subject: template(action.subject), message: template(action.message), stageId: action.stageId ? stageIds?.get(action.stageId) ?? action.stageId : undefined, value: action.field === 'stage' && action.value ? stageIds?.get(action.value) ?? action.value : action.value })),
      })),
      fromStageId: node.config.fromStageId ? stageIds?.get(node.config.fromStageId) ?? node.config.fromStageId : undefined,
      actions: node.config.actions?.map((action) => ({
        ...action,
        field: field(action.field),
        message: template(action.message),
        stageId: action.stageId ? (stageIds?.get(action.stageId) ?? action.stageId) : undefined,
        value:
          action.field === 'stage' && action.value
            ? (stageIds?.get(action.value) ?? action.value)
            : action.value,
      })),
      joinId: node.config.joinId ? ids.get(node.config.joinId) : undefined,
      stageId:
        stageIds && node.config.stageId
          ? (stageIds.get(node.config.stageId) ?? node.config.stageId)
          : node.config.stageId,
      value:
        stageIds && node.config.field === 'stage' && node.config.value
          ? (stageIds.get(node.config.value) ?? node.config.value)
          : node.config.value,
      condition: node.config.condition ? remapGroup(node.config.condition) : undefined,
      cases: node.config.cases?.map((item) => ({
        ...item,
        value: node.config.field === 'stage' ? (stageIds?.get(item.value) ?? item.value) : item.value,
      })),
    },
  }));
  copy.edges = copy.edges.map((edge) => ({
    ...edge,
    id: crypto.randomUUID(),
    source: ids.get(edge.source)!,
    target: ids.get(edge.target)!,
  }));
  return copy;
}
