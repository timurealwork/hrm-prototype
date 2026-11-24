import { funnelConfiguredFields } from './compat.ts';
import type { FieldBinding, FunnelConfig, HrmState } from './model.ts';

export function fieldRequirementStart(binding: FieldBinding) {
  // Older bindings used the same stage for availability and mandatory input.
  if (binding.enabled && binding.required) return binding.requiredFromStageId ?? binding.fromStageId;
}

function editableFunnel(state: HrmState, funnelId: string) {
  const funnel = state.funnels.find(item => item.id === funnelId);
  if (!funnel || funnel.archived) throw new Error('Воронка недоступна для редактирования.');
  return funnel;
}

function editableBinding(state: HrmState, funnel: FunnelConfig, fieldId: string) {
  const binding = funnelConfiguredFields(state, funnel).find(item => item.binding.fieldId === fieldId)?.binding;
  if (!binding) throw new Error('Поле недоступно в этой воронке.');
  return binding;
}

function saveBindings(funnel: FunnelConfig, changes: FieldBinding[]) {
  const byId = new Map(changes.map(binding => [binding.fieldId, binding]));
  funnel.bindings = funnel.bindings.map(binding => {
    const change = byId.get(binding.fieldId);
    byId.delete(binding.fieldId);
    return change ?? binding;
  });
  funnel.bindings.push(...byId.values());
  funnel.updatedAt = new Date().toISOString();
}

export function setFieldRequirement(state: HrmState, funnelId: string, fieldId: string, stageId: string | null) {
  const funnel = editableFunnel(state, funnelId);
  const binding = editableBinding(state, funnel, fieldId);
  if (stageId !== null && !funnel.stages.some(stage => stage.id === stageId && !stage.archiveStage)) {
    throw new Error('Выберите рабочий этап.');
  }
  saveBindings(funnel, [{ ...binding, required: stageId !== null, requiredFromStageId: stageId ?? undefined }]);
}

export function resetFieldRequirements(state: HrmState, funnelId: string) {
  const funnel = editableFunnel(state, funnelId);
  const changes = funnelConfiguredFields(state, funnel).flatMap(({ binding }) =>
    binding.required ? [{ ...binding, required: false, requiredFromStageId: undefined }] : []);
  if (changes.length) saveBindings(funnel, changes);
}
