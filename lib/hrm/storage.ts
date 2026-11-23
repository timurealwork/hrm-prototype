import { makeLeads } from '../../app/proto/lidy/crud-lidov/data.ts';
import type { HrmState, ProcessRun } from './model.ts';
import { HRM_PROGRAMS } from './programs.ts';
import { createSeed } from './seed.ts';

const SEED_EVENT = /^event-(\d+)-\d{3}$/;

type SavedRun = ProcessRun['simulation'];
type SavedLead = SavedRun['lead'];
type Scheme = Pick<SavedRun, 'process' | 'context' | 'stageIds'>;
type CompactRun = Omit<ProcessRun, 'simulation'> & {
  simulation: Omit<SavedRun, keyof Scheme | 'lead' | 'initialLead' | 'log'> & {
    scheme: number;
    snapshots: SavedLead[];
    lead: number;
    initialLead: number;
    log: (Omit<SavedRun['log'][number], 'lead' | 'input'> & { lead: number; input?: number })[];
  };
};
type PackedWorkspace = Omit<HrmState, 'runs'> & { runs: Record<string, CompactRun>; automationSchemes: Scheme[] };

function snapshots<T>() {
  const values: T[] = [];
  const indexes = new Map<string, number>();
  function index(value: T) {
    const key = JSON.stringify(value);
    let id = indexes.get(key);
    if (id === undefined) {
      id = values.length;
      indexes.set(key, id);
      values.push(value);
    }
    return id;
  }
  return { values, index };
}

/** Repeated scheme and lead snapshots stay inline in memory and share storage references. */
export function packWorkspace(state: HrmState): HrmState | PackedWorkspace {
  const events = state.events.filter(event => !SEED_EVENT.test(event.id));
  if (!state.runs || !Object.keys(state.runs).length) return { ...state, events };
  const schemes = snapshots<Scheme>();
  const runs = Object.fromEntries(Object.entries(state.runs).map(([id, { simulation, ...record }]) => {
    const { process, context, stageIds, lead, initialLead, log, ...execution } = simulation;
    const leadSnapshots = snapshots<SavedLead>();
    return [id, { ...record, simulation: {
      ...execution, scheme: schemes.index({ process, context, stageIds }),
      snapshots: leadSnapshots.values, lead: leadSnapshots.index(lead), initialLead: leadSnapshots.index(initialLead),
      log: log.map(({ lead, input, ...entry }) => ({
        ...entry, lead: leadSnapshots.index(lead), input: input && leadSnapshots.index(input),
      })),
    } }];
  }));
  return { ...state, events, runs, automationSchemes: schemes.values };
}

export function unpackWorkspace(saved: string): HrmState {
  const packed = JSON.parse(saved) as HrmState | PackedWorkspace;
  if (!('automationSchemes' in packed)) return packed;
  const { automationSchemes, runs, ...state } = packed;
  function resolve<T>(values: T[], index: number): T {
    const value = values[index];
    if (!value) throw new Error('Не удалось восстановить сохранённый запуск автоматизации.');
    return value;
  }
  return { ...state, runs: Object.fromEntries(Object.entries(runs).map(([id, { simulation, ...record }]) => {
    const { scheme, snapshots, lead, initialLead, log, ...execution } = simulation;
    return [id, { ...record, simulation: {
      ...execution, ...resolve(automationSchemes, scheme), lead: resolve(snapshots, lead), initialLead: resolve(snapshots, initialLead),
      log: log.map(({ lead, input, ...entry }) => ({
        ...entry, lead: resolve(snapshots, lead), input: input === undefined ? undefined : resolve(snapshots, input),
      })),
    } }];
  })) };
}

/** Возвращает демо-ленту, если в сохранённом снимке её нет. Удалённый кандидат ленту не получает. */
export function restoreSeedEvents(state: HrmState) {
  const have = new Set(state.events.map(event => event.id));
  for (let variant = 0; variant < HRM_PROGRAMS.length; variant++) {
    if (HRM_PROGRAMS[variant].demo) continue;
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
