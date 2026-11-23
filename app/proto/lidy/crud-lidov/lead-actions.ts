import type { Lead } from './data.ts';
import type { HrmState } from '../../../../lib/hrm/model.ts';
import { transitionError } from '../../../../lib/hrm/commands.ts';
import { projectLead } from '../../../../lib/hrm/selectors.ts';

export type LeadUndo = { before: Lead; after: Lead };
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const undoFields = ['owner', 'stage', 'archived', 'previous', 'reason'] as const;

/** Возвращает только поля отменяемого действия, сохраняя остальные актуальные данные. */
export function prepareLeadUndo(current: Lead, { before, after }: LeadUndo): Lead | null {
  if (current.id !== after.id || current.process !== after.process || current.candidateId !== after.candidateId || current.technical || current.archived !== after.archived) return null;
  const changed = undoFields.filter(key => !equal(before[key], after[key]));
  if (!changed.length || changed.some(key => !equal(current[key], after[key]))) return null;
  return { ...current, ...Object.fromEntries(changed.map(key => [key, before[key]])) };
}

export function restoreLeadStage(state: HrmState, leadId: number) {
  const lead = state.leads[leadId];
  const funnel = state.funnels.find(item => item.id === lead?.funnelId);
  if (!lead || !funnel) return;
  const stages = funnel.stages.filter(stage => !stage.archiveStage).sort((a, b) => a.order - b.order);
  const legacyStage = lead.snapshot ? undefined : stages.find(stage => stage.title === lead.previous);
  return legacyStage ?? stages.find(stage => stage.id === lead.stageId) ?? stages.find(stage => stage.id === funnel.startStageId) ?? stages[0];
}

export function prepareLeadStageChange(state: HrmState, lead: Lead, targetStageId: string, restore = false): { lead: Lead; error: string | null } {
  const record = state.leads[lead.id];
  if (!record) return { lead, error: 'Лид не найден.' };
  if (record.technical) return { lead, error: 'Технический архив недоступен.' };
  if (record.closureReason === 'transferred') return { lead, error: 'Участие завершено переводом.' };
  if (record.archived && Object.values(state.leads).some(other => other.candidateId === record.candidateId && other.active)) {
    return { lead, error: 'У кандидата уже есть активный лид. Используйте передачу.' };
  }
  const target = state.funnels.find(funnel => funnel.id === record.funnelId)?.stages.find(stage => stage.id === targetStageId && !stage.archiveStage);
  if (!target) return { lead, error: 'Выберите допустимый этап.' };
  const liveRecord = record.archived ? { ...record, snapshot: undefined } : record;
  const error = restore && record.archived ? null : transitionError(state, liveRecord, target.id);
  if (error) return { lead, error };
  const after = record.archived ? { ...projectLead(state, liveRecord), archived: false, reason: '' } : lead;
  return { lead: { ...after, stage: target.title }, error: null };
}
