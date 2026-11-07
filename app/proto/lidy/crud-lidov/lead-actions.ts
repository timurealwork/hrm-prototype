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

/** Одинаковые ограничения этапа для активного и обычного архивного участия. */
export function prepareLeadStageChange(state: HrmState, lead: Lead, target: string): { lead: Lead; error: string | null } {
  const record = state.leads[lead.id];
  const liveRecord = record && lead.archived ? { ...record, snapshot: undefined } : record;
  const current = liveRecord && lead.archived ? projectLead(state, liveRecord) : lead;
  const blocked = !record ? 'Лид не найден.' : record.technical ? 'Технический архив недоступен.' : record.closureReason === 'transferred' ? 'Участие завершено переводом.' : lead.archived && Object.values(state.leads).some(other => other.candidateId === record.candidateId && other.active) ? 'У кандидата уже есть активный лид. Используйте передачу.' : transitionError(state, liveRecord!, target) || (target === 'Оффер' && !current.phone ? 'Для оффера нужен телефон.' : null);
  if (blocked) return { lead, error: blocked };
  return { lead: { ...current, stage: target, ...(lead.archived ? { archived: false, reason: '' } : {}) }, error: null };
}
