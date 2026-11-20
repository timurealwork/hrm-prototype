import { normalizeEmail, normalizePhone, normalizeTelegram } from './contacts.ts';
import { candidateRoot, valueOf } from './selectors.ts';
import type { Candidate, Draft, HrmState, MatchStatus } from './model.ts';
export type Match = { id: string; a: number; b: number; reasons: string[]; evidence: string; status: MatchStatus; operationId?: string; changed?: boolean };
export const pairId = (a: number, b: number) => [a, b].sort((x, y) => x - y).join(':');
type ContactKeys = Pick<Draft, 'phone' | 'telegram' | 'email'>;
const normalizeKeys = ({ phone, telegram, email }: ContactKeys) => [normalizePhone(phone), normalizeTelegram(telegram), normalizeEmail(email)] as const;
const candidateKeys = (candidate: Candidate) => normalizeKeys({
  phone: String(valueOf(candidate, 'phone') ?? ''), telegram: String(valueOf(candidate, 'telegram') ?? ''), email: String(valueOf(candidate, 'email') ?? ''),
});
type NormalizedKeys = ReturnType<typeof normalizeKeys>;

function reasonsFor([phone, telegram, email]: NormalizedKeys, [otherPhone, otherTelegram, otherEmail]: NormalizedKeys) {
  const reasons: string[] = [];
  if (phone && phone === otherPhone) reasons.push('Телефон');
  if (telegram && telegram === otherTelegram) reasons.push('Telegram');
  if (email && email === otherEmail) reasons.push('Email');
  return reasons;
}
export function findMatches(state: HrmState, contacts: ContactKeys, exclude?: number) {
  const keys = normalizeKeys(contacts);
  if (!keys.some(Boolean)) return [];
  return Object.values(state.candidates).filter(c => !c.mergedInto && c.id !== exclude).flatMap(candidate => {
    const reasons = reasonsFor(keys, candidateKeys(candidate));
    return reasons.length ? [{ candidate, reasons }] : [];
  });
}
export function matchEvidence(s: HrmState, a: number, b: number) {
  const [phone, telegram, email] = candidateKeys(s.candidates[a]);
  const [otherPhone, otherTelegram, otherEmail] = candidateKeys(s.candidates[b]);
  const evidence = [phone, telegram, otherPhone, otherTelegram];
  // Сохраняем прежний формат решений для совпадений по телефону и Telegram.
  if (email && email === otherEmail && !(phone && phone === otherPhone) && !(telegram && telegram === otherTelegram)) evidence.push(email);
  return JSON.stringify(evidence);
}
export function allMatches(s: HrmState): Match[] {
  const people = Object.values(s.candidates).filter(c => !c.mergedInto), result: Match[] = [];
  for (let i = 0; i < people.length; i++)for (let j = i + 1; j < people.length; j++) {
    const a = people[i], b = people[j]; const reasons = reasonsFor(candidateKeys(a), candidateKeys(b));
    if (!reasons.length) continue;
    const id = pairId(a.id, b.id), evidence = matchEvidence(s, a.id, b.id), decision = s.decisions[id], changed = !!decision && decision.evidence !== evidence;
    result.push({ id, a: a.id, b: b.id, reasons, evidence, status: changed ? 'Не проверено' : decision?.status ?? 'Не проверено', changed });
  }
  for (const [id, decision] of Object.entries(s.decisions)) if (!result.some(m => m.id === id)) {
    const [a, b] = id.split(':').map(Number); if (!s.candidates[a] || !s.candidates[b]) continue; if (decision.status !== 'Объединено' && (candidateRoot(s, a) !== a || candidateRoot(s, b) !== b)) continue;
    result.push({ id, a, b, reasons: reasonsFor(candidateKeys(s.candidates[a]), candidateKeys(s.candidates[b])), evidence: decision.evidence, status: decision.status, operationId: decision.operationId });
  }
  return result;
}
export function setMatchDecision(s: HrmState, a: number, b: number, status: Exclude<MatchStatus, 'Объединено'>) {
  if (s.candidates[a]?.mergedInto || s.candidates[b]?.mergedInto) throw new Error('Карточки уже объединены. Откройте результат.');
  s.decisions[pairId(a, b)] = { status, evidence: matchEvidence(s, a, b), updated: new Date().toISOString() };
}
