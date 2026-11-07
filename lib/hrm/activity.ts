import { isEmploymentFunnel } from './funnel-kind.ts';
import type { HrmState } from './model.ts';

export type ActivityFilter =
  | { mode: 'all' }
  | { mode: 'recent'; days: 7 | 14 | 30 }
  | { mode: 'range'; from: string; to: string };

const dayMs = 86_400_000;
const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function activityDateKey(time: number): string {
  const parts = dateFormat.formatToParts(new Date(time));
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
}

function validDateKey(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

/** Пустые даты и невозможные календарные дни не считаются действием. */
export function latestActionTime(dates: (string | undefined)[]): number | null {
  let latest: number | null = null;
  for (const value of dates) {
    const date = value?.trim();
    if (!date) continue;
    const calendarDate = /^\d{4}-\d{2}-\d{2}/.exec(date)?.[0];
    if (calendarDate && !validDateKey(calendarDate)) continue;
    const time = Date.parse(date);
    if (Number.isFinite(time) && (latest === null || time > latest)) latest = time;
  }
  return latest;
}

function candidateRoot(state: HrmState, id: number): number {
  const path: number[] = [];
  const visited = new Map<number, number>();
  while (state.candidates[id]?.mergedInto !== undefined) {
    const cycleStart = visited.get(id);
    if (cycleStart !== undefined) return Math.min(...path.slice(cycleStart));
    visited.set(id, path.length);
    path.push(id);
    id = state.candidates[id].mergedInto!;
  }
  return id;
}

/** Общие действия кандидата и действия текущего участия; создание не подставляется. */
export function leadActivityTime(state: HrmState, leadId: number): number | null {
  const lead = state.leads[leadId];
  if (!lead) return null;
  const funnel = state.funnels.find(item => item.id === lead.funnelId);
  const root = candidateRoot(state, lead.candidateId);
  const dates: (string | undefined)[] = [lead.lastActivity];
  if (isEmploymentFunnel(funnel)) {
    for (const [id, value] of Object.entries(lead.values)) {
      if (state.definitions[id]?.key === 'lastActivity' && typeof value.value === 'string') dates.push(value.value);
    }
  }
  for (const event of state.events) {
    if (candidateRoot(state, event.personId) !== root) continue;
    const participation = /^participation-(\d+)$/.exec(event.attemptId ?? '');
    const eventLeadId = participation ? Number(participation[1]) : undefined;
    if (eventLeadId !== undefined && eventLeadId !== leadId && state.leads[eventLeadId]) continue;
    if (eventLeadId !== leadId && event.process && event.process !== funnel?.title) continue;
    dates.push(event.date);
  }
  return latestActionTime(dates);
}

export function matchesActivity(time: number | null, filter: ActivityFilter, now = Date.now()): boolean {
  if (filter.mode === 'all') return true;
  if (time === null || !Number.isFinite(time)) return false;
  const day = activityDateKey(time);
  if (filter.mode === 'range') {
    return validDateKey(filter.from) && validDateKey(filter.to)
      && filter.from <= filter.to && day >= filter.from && day <= filter.to;
  }
  if (!Number.isFinite(now) || time > now) return false;
  const today = activityDateKey(now);
  const start = new Date(Date.parse(today + 'T00:00:00Z') - (filter.days - 1) * dayMs).toISOString().slice(0, 10);
  return day >= start && day <= today;
}
