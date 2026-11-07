import { normalizePhone, normalizeTelegram } from './contacts.ts';
import { candidateRoot, valueOf } from './selectors.ts';
import type { HrmState, MatchStatus } from './model.ts';
export type Match = { id: string; a: number; b: number; reasons: string[]; evidence: string; status: MatchStatus; operationId?: string; changed?: boolean };
export const pairId = (a: number, b: number) => [a, b].sort((x, y) => x - y).join(':');
export function reasonsFor(phone: string, telegram: string, otherPhone: string, otherTelegram: string) {
  const reasons: string[] = [];
  const p = normalizePhone(phone), t = normalizeTelegram(telegram);
  if (p && p === normalizePhone(otherPhone)) reasons.push('Телефон');
  if (t && t === normalizeTelegram(otherTelegram)) reasons.push('Telegram');
  return reasons;
}
export function findMatches(state: HrmState, phone: string, telegram: string, exclude?: number) {
  if (!normalizePhone(phone) && !normalizeTelegram(telegram)) return [];
  return Object.values(state.candidates).filter(c => !c.mergedInto && c.id !== exclude).flatMap(candidate => {
    const reasons = reasonsFor(phone, telegram, String(valueOf(candidate, 'phone') ?? ''), String(valueOf(candidate, 'telegram') ?? ''));
    return reasons.length ? [{ candidate, reasons }] : [];
  });
}
export function matchEvidence(s: HrmState, a: number, b: number) {
  const p = (id: number) => normalizePhone(String(valueOf(s.candidates[id], 'phone') ?? ''));
  const t = (id: number) => normalizeTelegram(String(valueOf(s.candidates[id], 'telegram') ?? ''));
  return JSON.stringify([p(a), t(a), p(b), t(b)]);
}
export function allMatches(s: HrmState): Match[] {
  const people = Object.values(s.candidates).filter(c => !c.mergedInto), result: Match[] = [];
  for (let i = 0; i < people.length; i++)for (let j = i + 1; j < people.length; j++) {
    const a = people[i], b = people[j]; const reasons = reasonsFor(String(valueOf(a, 'phone') ?? ''), String(valueOf(a, 'telegram') ?? ''), String(valueOf(b, 'phone') ?? ''), String(valueOf(b, 'telegram') ?? ''));
    if (!reasons.length) continue;
    const id = pairId(a.id, b.id), evidence = matchEvidence(s, a.id, b.id), decision = s.decisions[id], changed = !!decision && decision.evidence !== evidence;
    result.push({ id, a: a.id, b: b.id, reasons, evidence, status: changed ? 'Не проверено' : decision?.status ?? 'Не проверено', changed });
  }
  for (const [id, decision] of Object.entries(s.decisions)) if (!result.some(m => m.id === id)) {
    const [a, b] = id.split(':').map(Number); if (!s.candidates[a] || !s.candidates[b]) continue; if (decision.status !== 'Объединено' && (candidateRoot(s, a) !== a || candidateRoot(s, b) !== b)) continue;
    result.push({ id, a, b, reasons: reasonsFor(String(valueOf(s.candidates[a], 'phone') ?? ''), String(valueOf(s.candidates[a], 'telegram') ?? ''), String(valueOf(s.candidates[b], 'phone') ?? ''), String(valueOf(s.candidates[b], 'telegram') ?? '')), evidence: decision.evidence, status: decision.status, operationId: decision.operationId });
  }
  return result;
}
export function setMatchDecision(s: HrmState, a: number, b: number, status: Exclude<MatchStatus, 'Объединено'>) {
  if (s.candidates[a]?.mergedInto || s.candidates[b]?.mergedInto) throw new Error('Карточки уже объединены. Откройте результат.');
  s.decisions[pairId(a, b)] = { status, evidence: matchEvidence(s, a, b), updated: new Date().toISOString() };
}
