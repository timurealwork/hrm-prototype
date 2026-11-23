import { ensureHiringDemo } from '../automation/hiring-demo.ts';
import { makeLeads, processes, stages } from '../../app/proto/lidy/crud-lidov/data.ts';
import { seedEmployment, employmentStages } from '../../app/proto/lidy/crud-lidov/employment.ts';
import { seedCards } from '../../app/proto/kartochka-kandidata/crud-kartochki-kandidata/hr/data.ts';
import { seedTemplates } from '../../app/proto/kartochka-kandidata/vybor-protsessov-1s/data.ts';
import { makeHistory } from '../../app/proto/lidy/istoriya-lida/mock-data.ts';
import { idForKey, makeDefinitions, definitionForLabel } from './field-registry.ts';
import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS } from './programs.ts';
import type { HrmState, LeadRecord, FunnelConfig } from './model.ts';
import { createStageGraph } from './stage-transitions.ts';
export const funnelId = (index: number) => ['mass', 'office', 'project', 'employment'][index];

export function seedStageGraph(funnel: Pick<FunnelConfig, 'id' | 'programId' | 'stages'>) {
  const index = processes.findIndex((_, i) => funnel.id === funnelId(i) || funnel.id === `${funnel.programId}:${funnelId(i)}`);
  if (index === -1) return createStageGraph(funnel.stages);
  const routes = index === 3
    ? [[0, 1], [1, 2], [1, 4], [2, 1], [3, 2], [3, 4], [3, 7], [4, 3], [4, 5], [4, 7], [5, 3], [5, 6], [5, 7], [7, 1]]
    : [[0, 1], [1, 0], [1, 2], [1, 3], [2, 3]];
  const graph = createStageGraph(funnel.stages, routes.map(([source, target]) => [`${funnel.id}:${source}`, `${funnel.id}:${target}`]));
  if (index === 3) {
    const positions = [[1, 4], [7, 4], [7, 8], [13, 8], [13, 4], [19, 4], [25, 1], [25, 8]];
    for (const node of graph.nodes) {
      const position = positions[Number(node.stageId.slice(funnel.id.length + 1))];
      if (position) [node.x, node.y] = position;
    }
  }
  return graph;
}

function demoDates(index: number) {
  return { createdAt: `2026-10-0${index + 1}T09:00:00Z`, updatedAt: `2026-10-2${index + 1}T09:00:00Z` };
}
export function isExtraDemoFunnel(funnel: FunnelConfig) {
  if (funnel.id === 'mass' || funnel.id === 'demo-seasonal') return false;
  const index = processes.findIndex((title, i) => title === funnel.title &&
    (funnel.id === funnelId(i) || funnel.id === funnel.programId + ':' + funnelId(i)));
  if (index >= 0) return !funnel.updatedAt || funnel.updatedAt === demoDates(index).updatedAt;
  return funnel.id === 'demo-internships' && funnel.updatedAt === demoDates(4).updatedAt;
}
/** Только конфигурации: просмотр программ не создаёт кандидатов или участий. */
export function programFunnelConfigs(state: HrmState, programId: string): FunnelConfig[] {
  if (state.funnels.some(f => f.programId === programId)) return state.funnels.filter(f => f.programId === programId);
  if (!HRM_PROGRAMS.some(p => p.id === programId && !p.demo)) return [];
  const cards = state.templates.filter(c => c.programId === programId);
  const primary = cards.find(c => c.active) ?? cards[0];
  return processes.map((title, index) => {
    const id = programId === DEFAULT_PROGRAM_ID ? funnelId(index) : programId + ':' + funnelId(index);
    const funnel = { id, title, ...demoDates(index), programId, templateId: primary?.id ?? programId + ':kk-1', startStageId: id + ':0',
      stages: (index === 3 ? employmentStages : stages).map((title, order) => ({ id: id + ':' + order, title, order })), bindings: [] };
    return { ...funnel, graph: seedStageGraph(funnel) };
  });
}
/** Материализует конфигурации при записи, без примешивания моковых людей другой программы. */
export function ensureProgramFunnels(state: HrmState, programId: string) {
  const configs = programFunnelConfigs(state, programId);
  if (!configs.length || state.funnels.some(f => f.programId === programId)) return;
  if (!state.templates.some(c => c.id === configs[0].templateId)) {
    const base = state.templates.find(c => c.id === 'kk-1') ?? seedCards.find(c => c.id === 'kk-1')!;
    state.templates.push({ ...structuredClone(base), id: configs[0].templateId, programId });
  }
  state.funnels.push(...structuredClone(configs));
}
export function createSeed(variant = 0): HrmState {
  const programId = HRM_PROGRAMS[variant]?.id ?? DEFAULT_PROGRAM_ID;
  const scopedFunnelId = (i: number) => variant ? programId + ":" + funnelId(i) : funnelId(i);
  const definitions = makeDefinitions();
  const funnels: FunnelConfig[] = processes.map((title, i) => {
    const list = i === 3 ? employmentStages : stages;
    return {
      id: scopedFunnelId(i), title, ...demoDates(i), programId, templateId: i === 1 ? 'kk-4' : i === 2 ? 'kk-3' : 'kk-1', startStageId: scopedFunnelId(i) + ':0',
      stages: list.map((title, order) => ({ id: scopedFunnelId(i) + ':' + order, title, order })), bindings: []
    };
  });
  if (variant === 0) {
    funnels.push(...[
      { id: 'demo-internships', title: 'Подбор стажёров', description: 'Подготовка нового набора на стажировку.', draft: true },
      { id: 'demo-seasonal', title: 'Сезонный набор', description: 'Завершённая кампания подбора.', archived: true },
    ].map((demo, index) => ({
      ...demo, ...demoDates(index + 4), programId, templateId: 'kk-1', canReceive: false,
      startStageId: demo.id + ':0', stages: [{ id: demo.id + ':0', title: 'Новый', order: 0 }], bindings: [],
    })));
  }
  for (const funnel of funnels) funnel.graph = seedStageGraph(funnel);
  const templates = structuredClone(seedCards).map(card => ({ ...card, tabs: card.tabs.map(tab => ({ ...tab, groups: tab.groups.map(group => ({ ...group, fields: group.fields.map(field => ({ ...field, fieldId: field.libraryId ?? definitionForLabel(definitions, field.label)?.id ?? 'legacy:' + card.id + ':' + tab.title + ':' + group.title + ':' + field.label })) })) })) }));
  for (const card of templates) for (const tab of card.tabs) for (const group of tab.groups) for (const field of group.fields) {
    if (!definitions[field.fieldId!]) definitions[field.fieldId!] = { id: field.fieldId!, key: field.fieldId!, label: field.label, type: 'text', scope: 'lead', source: '1c', section: group.title };
  }
  const state: HrmState = { version: 1, revision: 0, candidates: {}, leads: {}, definitions, funnels, templates, trash: [], connections: Object.fromEntries(seedTemplates.map(t => [t.id, t.connected])), processWarnings: {}, views: {}, events: [], comments: [], decisions: {}, operations: {}, drafts: {}, legacy: {}, nextId: 1200 };
  state.nextId += variant * 1000;
  const leads = makeLeads(variant); const employments = seedEmployment(leads);
  for (const old of leads) {
    const fi = processes.indexOf(old.process); const funnel = funnels[fi];
    const record: LeadRecord = { id: old.id, candidateId: old.id, funnelId: funnel.id, stageId: funnel.stages.find(s => s.title === old.stage)?.id ?? funnel.startStageId, owner: old.owner, created: old.created, lastActivity: old.lastActivity, active: !old.archived, archived: old.archived, technical: old.technical, previous: old.previous, reason: old.reason, values: {} };
    const candidate = { id: old.id, values: {} as HrmState['candidates'][number]['values'] };
    for (const [key, value] of Object.entries(old)) {
      if (['id', 'process', 'stage', 'owner', 'created', 'lastActivity', 'archived', 'technical', 'previous', 'reason'].includes(key)) continue;
      const id = idForKey(key); if (!definitions[id]) definitions[id] = { id, key, label: key, type: 'text', scope: 'lead', source: 'system', section: 'Основное' };
      (definitions[id].scope === 'candidate' ? candidate.values : record.values)[id] = { value, origin: 'Исходная карточка' };
    }
    state.candidates[candidate.id] = candidate; state.leads[record.id] = record;
    const history = makeHistory(old);
    state.events.push(...history.events.filter(e => !['merged', 'attempt-archived', 'automation-stopped'].includes(e.type)));
    state.comments.push(...history.comments);
    if (employments[old.id]) {
      const employment = employments[old.id]; const newId = state.nextId++;
      record.active = false; record.archived = true; record.reason = 'Передан в Трудоустройство РФ';
      const current: LeadRecord = { ...record, id: newId, funnelId: scopedFunnelId(3), stageId: funnels[3].stages.find(s => s.title === employment.stage)!.id, active: !employment.excluded, archived: employment.excluded, technical: false, reason: employment.exclusionReason, values: {} };
      for (const [key, value] of Object.entries(employment)) {
        if (key === 'stage') continue;
        const id = idForKey(key); if (!definitions[id]) definitions[id] = { id, key, label: key, type: 'text', scope: 'lead', source: 'system', section: 'Трудоустройство' };
        current.values[id] = { value, origin: 'Трудоустройство РФ' };
      }
      state.leads[newId] = current;
    }
  }
  if (variant) { state.nextId = Math.max(state.nextId, 1400 + variant * 1000); return state; }
  // Независимые кандидаты с общими контактами. Они становятся одной личностью только по решению HR.
  const examples = [
    { id: 1301, name: 'Иван Петров', phone: '+7 916 234-56-78', telegram: '@ivan_petrov', email: 'ivan.petrov@example.ru', funnel: 0 },
    { id: 1302, name: 'Иван Сергеевич Петров', phone: '8 (916) 234-56-78', telegram: '@ivan_p_work', email: 'petrov.work@example.ru', funnel: 1 },
    { id: 1303, name: 'Марина Соколова', phone: '+7 921 345-67-89', telegram: '@marina_sokolova', email: 'marina@example.ru', funnel: 0 },
    { id: 1304, name: 'Марина Андреевна Соколова', phone: '+7 950 111-22-33', telegram: '@MARINA_SOKOLOVA', email: '', funnel: 2 },
    { id: 1305, name: 'Алексей Волков', phone: '+7 903 222-33-44', telegram: '@alex_volkov', email: 'alex@example.ru', funnel: 0 },
    { id: 1306, name: 'Алексей Николаевич Волков', phone: '+7 903 222-33-44', telegram: '@alex_n_volkov', email: '', funnel: 1 },
    { id: 1310, name: 'Дмитрий Никитин', phone: '+7 999 222-44-55', telegram: '@d_nikitin', email: 'nikitin@example.ru', funnel: 0 },
    { id: 1311, name: 'Дмитрий Алексеевич Никитин', phone: '+7 999 222-44-55', telegram: '@d_nikitin', email: '', funnel: 2 },
    { id: 1307, name: 'Ольга Миронова', phone: '+7 905 555-66-77', telegram: '@olga_mironova', email: 'olga@example.ru', funnel: -1 },
    { id: 1312, name: 'Алина Орлова', email: 'alina.orlova@example.ru', funnel: 'demo-seasonal' },
    { id: 1313, name: 'Максим Кузнецов', email: 'maxim.kuznetsov@example.ru', funnel: 'demo-seasonal' },
  ];
  for (const example of examples) {
    const values = Object.fromEntries(Object.entries(example).filter(([k]) => !['id', 'funnel'].includes(k)).map(([k, value]) => [idForKey(k), { value, confirmed: k === 'phone' || k === 'telegram', origin: 'Карточка кандидата' }]));
    state.candidates[example.id] = { id: example.id, values, ...([1305, 1306].includes(example.id) ? { accountId: 'account-' + example.id } : {}) };
    const f = typeof example.funnel === 'number' ? funnels[example.funnel] : funnels.find(item => item.id === example.funnel);
    if (f) {
      state.leads[example.id] = { id: example.id, candidateId: example.id, funnelId: f.id, stageId: f.startStageId, owner: 'Анна Смирнова', created: '2026-10-24', active: true, archived: false, technical: false, previous: 'Новый', reason: '', values: {} };
      state.events.push({ id: 'seed-added-' + example.id, personId: example.id, attemptId: 'participation-' + example.id, process: f.title, type: 'added', categories: ['system'], date: '2026-10-24T09:00:00Z', author: 'Анна Смирнова', title: 'Добавлен в воронку' });
    }
  }
  const automationId = idForKey('automationRunning'); state.definitions[automationId] = { id: automationId, key: 'automationRunning', label: 'Выполняется автоматизация', type: 'boolean', scope: 'lead', source: 'system', section: 'Служебное' };
  state.leads[1311].values[automationId] = { value: true, origin: 'Внешняя автоматизация' };
  enrichMatchDemo(state);
  state.nextId = 1400;
  ensureHiringDemo(state);
  return state;
}

/** Однократное дополнение конкретной демо-пары; пользовательские значения и архивы не меняются. */
export function enrichMatchDemo(state: HrmState) {
  const marker = 'match-demo-fields-v2'; if (state.legacy[marker]) return;
  const examples = [
    { id: 1301, name: 'Иван Петров', birthDate: '1993-05-12', city: 'Москва', region: 'Москва', candidateType: 'Внешний', source: 'hh.ru', gender: 'Мужской' },
    { id: 1302, name: 'Иван Сергеевич Петров', birthDate: '1994-05-12', city: 'Химки', region: 'Московская область', candidateType: 'Внутренний', source: 'Рекомендация', gender: 'Мужской' },
  ];
  for (const example of examples) {
    const candidate = state.candidates[example.id];
    if (!candidate || candidate.mergedInto || Object.values(state.operations).some(op => op.sourceIds.includes(example.id))) continue;
    const name = candidate.values[idForKey('name')];
    if (name?.value !== example.name || name.origin !== 'Карточка кандидата') continue;
    for (const [key, value] of Object.entries(example)) {
      if (key === 'id' || key === 'name') continue;
      const id = idForKey(key);
      if (!(id in candidate.values) && state.definitions[id]?.scope === 'candidate') candidate.values[id] = { value, origin: 'Демо-пара из массового и офисного подбора' };
    }
  }
  state.legacy[marker] = true;
}

/** Подключает моковый набор программы один раз в тот же реестр, не заменяя записи пользователя. */
export function ensureProgramWorkspace(state: HrmState, programId: string) {
  const variant = HRM_PROGRAMS.findIndex(p => p.id === programId);
  if (variant < 1 || HRM_PROGRAMS[variant].demo || state.funnels.some(f => f.programId === programId)) return;
  const seed = createSeed(variant);
  const cards = state.templates.filter(c => c.programId === programId);
  if (!cards.length) {
    const base = seed.templates.find(c => c.id === 'kk-1')!;
    const card = { ...structuredClone(base), id: programId + ':kk-1', programId };
    state.templates.push(card); cards.push(card);
  }
  const primary = cards.find(c => c.active) ?? cards[0];
  for (const funnel of seed.funnels) { funnel.templateId = primary.id; state.funnels.push(funnel); }
  for (const [id, candidate] of Object.entries(seed.candidates)) if (!state.candidates[Number(id)]) state.candidates[Number(id)] = candidate;
  for (const [id, lead] of Object.entries(seed.leads)) if (!state.leads[Number(id)]) state.leads[Number(id)] = lead;
  const events = new Set(state.events.map(e => e.id));
  state.events.push(...seed.events.filter(e => !events.has(e.id)));
  const comments = new Set(state.comments.map(c => c.id));
  state.comments.push(...seed.comments.filter(c => !comments.has(c.id)));
  Object.assign(state.definitions, Object.fromEntries(Object.entries(seed.definitions).filter(([id]) => !state.definitions[id])));
  state.nextId = Math.max(state.nextId, seed.nextId);
}
