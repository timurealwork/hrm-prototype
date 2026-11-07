import { makeLeads } from '../../app/proto/lidy/crud-lidov/data.ts';
import type { HrmState } from './model.ts';
import { HRM_PROGRAMS } from './programs.ts';
import { createSeed } from './seed.ts';

const SEED_EVENT = /^event-(\d+)-\d{3}$/;

/** Снимок для localStorage: демо-лента лида не пишется, свои события остаются. */
export function packWorkspace(state: HrmState): HrmState {
  if (!state.events.some(event => SEED_EVENT.test(event.id))) return state;
  return { ...state, events: state.events.filter(event => !SEED_EVENT.test(event.id)) };
}

/** Возвращает демо-ленту, если в сохранённом снимке её нет. Удалённый кандидат ленту не получает. */
export function restoreSeedEvents(state: HrmState) {
  const have = new Set(state.events.map(event => event.id));
  for (let variant = 0; variant < HRM_PROGRAMS.length; variant++) {
    if (!state.funnels.some(funnel => funnel.programId === HRM_PROGRAMS[variant].id)) continue;
    const leads = makeLeads(variant);
    const base = leads[0].id;
    const last = leads[leads.length - 1].id;
    if (state.events.some(event => { const id = Number(SEED_EVENT.exec(event.id)?.[1]); return id >= base && id <= last; })) continue;
    for (const event of createSeed(variant).events) {
      if (!SEED_EVENT.test(event.id) || have.has(event.id)) continue;
      if (!state.candidates[event.personId] && !state.leads[event.personId]) continue;
      state.events.push(event);
      have.add(event.id);
    }
  }
}
