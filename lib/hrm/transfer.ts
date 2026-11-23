import { isEmploymentFunnel } from './funnel-kind.ts';
import type { HrmState, Draft, Candidate, LeadRecord, FunnelConfig } from './model.ts';
import type { Lead } from '../../app/proto/lidy/crud-lidov/data.ts';
import { makeEmployment } from '../../app/proto/lidy/crud-lidov/employment.ts';
import { idForKey } from './field-registry.ts';
import { activeLead, projectLead } from './selectors.ts';
import { snapshotLead } from './commands.ts';
import { normalizeEmail, normalizePhone, normalizeTelegram } from './contacts.ts';
import { findMatches, matchEvidence, pairId } from './matches.ts';
import { ensureProgramFunnels } from './seed.ts';
import { HRM_PROGRAMS } from './programs.ts';
import { funnelCatalog as transferCatalog } from './funnels.ts';
export { transferCatalog };
export type TransferOptions = { confirmed?: boolean; stageId?: string; expectedSourceLeadId?: number; expectedSourceStageId?: string; comment?: string };
export function availableTransferStages(f: FunnelConfig) {
  return f.stages.filter(st => !st.rejectionStage && st.transferEntry !== false && !(isEmploymentFunnel(f) && ['Утверждены', 'Не утверждены'].includes(st.title))).sort((a, b) => a.order - b.order);
}
export function sourceTransferBlocker(s: HrmState, sourceLeadId: number): string | null {
  const source = s.leads[sourceLeadId];
  if (!source || !source.active || source.archived || source.technical || !s.candidates[source.candidateId] || s.candidates[source.candidateId].mergedInto) return 'Исходное участие больше не активно. Откройте актуальную карточку лида.';
  const funnel = s.funnels.find(f => f.id === source.funnelId);
  if (!funnel) return 'Исходный процесс не найден.';
  if (funnel.canTransferOut === false) return 'Нет права переносить лидов из этого процесса.';
  return unsafeLeadReason(s, source);
}
function destinationBlocker(f: FunnelConfig | undefined, stageId: string) {
  if (!f) return 'Целевой процесс больше недоступен.';
  if (f.archived) return 'Целевой процесс находится в архиве.';
  if (f.draft) return 'Целевой процесс ещё в черновике.';
  if (f.canReceive === false) return 'Нет права добавлять лидов в целевой процесс.';
  const available = availableTransferStages(f);
  if (!available.length) return 'В целевом процессе нет доступных стартовых этапов.';
  if (!available.some(st => st.id === stageId)) return 'Выберите доступный стартовый этап целевого процесса.';
  return null;
}
export function transferBlocker(s: HrmState, sourceLeadId: number, targetFunnelId: string, stageId: string): string | null {
  const sourceError = sourceTransferBlocker(s, sourceLeadId); if (sourceError) return sourceError;
  const source = s.leads[sourceLeadId];
  if (source.funnelId === targetFunnelId || Object.values(s.leads).some(l => l.candidateId === source.candidateId && l.funnelId === targetFunnelId && l.active)) return 'Лид уже находится в этом процессе.';
  return destinationBlocker(transferCatalog(s).find(f => f.id === targetFunnelId), stageId);
}

export type FunnelTransferPlan = { funnelId: string; leadIds: number[] };

/** Вызывается внутри одной транзакции HRM вместе со сменой статуса, если она нужна. */
export function transferFunnelLeads(state: HrmState, sourceId: string, plan: FunnelTransferPlan) {
  const target = transferCatalog(state).find(funnel => funnel.id === plan.funnelId);
  if (!target) throw new Error('Целевая воронка больше недоступна.');
  const stageId = target.startStageId;
  const leads = [...new Set(plan.leadIds)].map(id => {
    const lead = state.leads[id];
    if (!lead || lead.funnelId !== sourceId) throw new Error(`Лид №${id} больше не находится в исходной воронке.`);
    const blocker = transferBlocker(state, id, plan.funnelId, stageId);
    if (blocker) throw new Error(`Лид №${id}. ${blocker}`);
    return lead;
  });
  for (const lead of leads) {
    addCandidateToFunnel(state, lead.candidateId, plan.funnelId, {
      confirmed: true, stageId, expectedSourceLeadId: lead.id, expectedSourceStageId: lead.stageId,
    });
  }
}
export const draftKeys = ['name', 'phone', 'telegram', 'email', 'city', 'source'] as const;
export function draftValidationIssue(draft: Draft) {
  if (!draft.name.trim()) return { field: 'name', message: 'Укажите имя кандидата.' } as const;
  if (draft.phone.trim() && !normalizePhone(draft.phone)) return { field: 'phone', message: 'Введите телефон полностью.' } as const;
  if (draft.telegram.trim() && !normalizeTelegram(draft.telegram)) return { field: 'telegram', message: 'Проверьте Telegram: от 5 до 32 букв, цифр и символов подчёркивания.' } as const;
  if (draft.email.trim() && !normalizeEmail(draft.email)) return { field: 'email', message: 'Проверьте email.' } as const;
  return null;
}
export function validateDraft(draft: Draft) {
  return draftValidationIssue(draft)?.message ?? null;
}
export function unsafeLeadReason(s: HrmState, lead: LeadRecord) {
  const status = lead.values[idForKey('transferStatus')]?.value;
  if (['Проверка', 'Отправляется'].includes(String(status))) return 'Выполняется передача документов. Дождитесь её завершения.';
  if (lead.values[idForKey('automationRunning')]?.value) return 'Работает автоматизация. Её остановка здесь недоступна; объединение или передача заблокированы.';
  return null;
}
export function applyCandidateDraft(s: HrmState, candidate: Candidate, draft: Draft, keys: string[]) {
  for (const key of keys) {
    if (!draftKeys.includes(key as typeof draftKeys[number])) throw new Error('Поле не относится к общим сведениям.');
    const id = idForKey(key), before = candidate.values[id], value = draft[key as keyof Draft].trim();
    if (before?.confirmed && String(before.value) !== value) throw new Error('Подтверждённый контакт можно выбрать только при объединении карточек.');
    if (value && String(before?.value ?? '') !== value) {
      candidate.values[id] = { value, origin: 'Перенесено HR из формы' };
      s.events.unshift({ id: crypto.randomUUID(), personId: candidate.id, type: 'fields', categories: ['fields'], date: new Date().toISOString(), author: 'Анна Смирнова', title: 'Перенесены данные из формы', changes: [{ field: s.definitions[id]?.label ?? key, before: String(before?.value ?? ''), after: value }] });
    }
  }
}
export function addCandidateToFunnel(s: HrmState, candidateId: number, funnelId: string, transfer: boolean | TransferOptions = false): number {
  const options: TransferOptions = typeof transfer === 'boolean' ? { confirmed: transfer } : transfer;
  const candidate = s.candidates[candidateId], f = transferCatalog(s).find(f => f.id === funnelId);
  if (!candidate || candidate.mergedInto || !f) throw new Error('Кандидат или воронка не найдены.');
  const current = activeLead(s, candidateId);
  if (options.expectedSourceLeadId !== undefined && current?.id !== options.expectedSourceLeadId) throw new Error('Исходное участие изменилось. Откройте актуальную карточку и повторите перенос.');
  if (options.expectedSourceStageId !== undefined && current?.stageId !== options.expectedSourceStageId) throw new Error('Этап исходного участия изменился. Проверьте последствия переноса ещё раз.');
  // Старый вызов из создания открывает уже существующее участие, не создавая новое.
  if (current?.funnelId === funnelId && typeof transfer === 'boolean') return current.id;
  const stageId = options.stageId ?? f.startStageId;
  const error = current ? transferBlocker(s, current.id, funnelId, stageId) : destinationBlocker(f, stageId);
  if (error) throw new Error(error);
  if (current && !options.confirmed) throw new Error('Подтвердите передачу между воронками.');
  const note = options.comment?.trim() ?? '';
  if (note.length > 2000) throw new Error('Комментарий не должен превышать 2000 символов.');
  // Все проверки выполнены до изменения исходного участия. Хранилище фиксирует целиком один снимок.
  ensureProgramFunnels(s, f.programId);
  const oldFunnel = current ? s.funnels.find(f => f.id === current.funnelId)! : undefined;
  const id = s.nextId++, date = new Date().toISOString();
  if (current) {
    current.snapshot = snapshotLead(s, current); current.active = false; current.archived = true;
    current.previous = oldFunnel!.stages.find(st => st.id === current.stageId)?.title ?? '';
    current.reason = 'Переведён в ' + f.title; current.closureReason = 'transferred'; current.closedAt = date; current.transferredToLeadId = id; current.lastActivity = date;
  }
  const lead: LeadRecord = { id, candidateId, funnelId, stageId, owner: 'Анна Смирнова', created: date, lastActivity: date, active: true, archived: false, technical: false, previous: '', reason: '', values: {} };
  s.leads[id] = lead;
  if (isEmploymentFunnel(f)) {
    const employment = makeEmployment(projectLead(s, lead) as Lead);
    for (const [key, value] of Object.entries(employment)) if (key !== 'stage') lead.values[idForKey(key)] = { value };
  }
  const programName = (id: string) => HRM_PROGRAMS.find(p => p.id === id)?.title ?? id;
  if (current) s.events.unshift({ id: crypto.randomUUID(), personId: candidateId, attemptId: 'participation-' + current.id, process: oldFunnel!.title, type: 'transferred', categories: ['stage', 'system'], date, author: 'Анна Смирнова', title: 'Передан в другую воронку', reason: current.reason, text: note || undefined,
    transfer: { sourceLeadId: current.id, targetLeadId: id, sourceFunnelId: current.funnelId, targetFunnelId: f.id, sourceStageId: current.stageId, targetStageId: stageId, sourceProgramId: oldFunnel!.programId, targetProgramId: f.programId },
    details: ['Из ' + programName(oldFunnel!.programId) + ' / ' + oldFunnel!.title + ' / ' + current.previous, 'В ' + programName(f.programId) + ' / ' + f.title + ' / ' + f.stages.find(st => st.id === stageId)!.title, 'Статус исходного участия: Переведён. Данные, документы и история сохранены.'] });
  s.events.unshift({ id: crypto.randomUUID(), personId: candidateId, attemptId: 'participation-' + id, process: f.title, type: 'added', categories: ['system'], date, author: 'Анна Смирнова', title: current ? 'Принят в новую воронку' : 'Добавлен в воронку', details: [current ? 'Передан из ' + programName(oldFunnel!.programId) + ' / ' + oldFunnel!.title : 'Создан новый лид', 'Начальный этап: ' + f.stages.find(st => st.id === stageId)!.title] });
  if (note) {
    const commentId = crypto.randomUUID();
    s.comments.push({ id: commentId, personId: candidateId, attemptId: 'participation-' + id, author: 'Анна Смирнова', date, text: note });
    s.events.unshift({ id: crypto.randomUUID(), personId: candidateId, attemptId: 'participation-' + id, process: f.title, type: 'comment-added', categories: ['comment'], date, author: 'Анна Смирнова', title: 'Комментарий при переносе', commentId, text: note });
  }
  return id;
}
export function createCandidateLead(s: HrmState, funnelId: string, draft: Draft, allowSeparate = false) {
  const error = validateDraft(draft); if (error) throw new Error(error);
  const funnel = transferCatalog(s).find(item => item.id === funnelId);
  if (funnel && !funnel.startStageId) throw new Error('Добавьте этап в воронку перед созданием лида.');
  const matches = findMatches(s, draft);
  if (matches.length && !allowSeparate) throw new Error('Найдены совпадения. Используйте существующего кандидата или подтвердите отдельное создание.');
  const candidateId = s.nextId++, candidate: Candidate = { id: candidateId, values: {} };
  for (const key of draftKeys) candidate.values[idForKey(key)] = { value: draft[key].trim(), origin: 'Создание HR' };
  s.candidates[candidateId] = candidate; const leadId = addCandidateToFunnel(s, candidateId, funnelId);
  for (const match of matches) s.decisions[pairId(candidateId, match.candidate.id)] = { status: 'Не проверено', evidence: matchEvidence(s, ...[candidateId, match.candidate.id].sort((a, b) => a - b) as [number, number]), updated: new Date().toISOString() };
  delete s.drafts[funnelId]; return { candidateId, leadId, matches: matches.map(m => m.candidate.id) };
}
