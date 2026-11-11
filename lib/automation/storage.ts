import type { HrmState } from '../hrm/model.ts';
import { funnelCatalog } from '../hrm/funnels.ts';
import { ensureProgramFunnels } from '../hrm/seed.ts';
import type { Automation } from './model.ts';
import { validateAutomation } from './validate.ts';
import { processFields } from '../hrm/custom-fields.ts';

export function saveAutomation(
  state: HrmState,
  funnelId: string,
  process: Automation,
  expected: string | null,
) {
  const funnel = funnelCatalog(state).find((item) => item.id === funnelId);
  if (!funnel) throw new Error('Воронка не найдена.');
  const current = funnel.automations?.find((item) => item.id === process.id);
  if ((current ? JSON.stringify(current) : null) !== expected)
    throw new Error('Процесс изменён в другом окне. Откройте его заново перед сохранением.');
  if (!process.name.trim()) throw new Error('Введите название процесса.');
  ensureProgramFunnels(state, funnel.programId);
  const saved = state.funnels.find((item) => item.id === funnelId)!;
  saved.automations = current
    ? (saved.automations ?? []).map(item => item.id === process.id ? structuredClone(process) : item)
    : [...(saved.automations ?? []), structuredClone(process)];
  saved.updatedAt = new Date().toISOString();
}

export function publishAutomation(state: HrmState, funnelId: string, process: Automation, expected: string | null) {
  const funnel = state.funnels.find(item => item.id === funnelId);
  if (!funnel) throw new Error('Воронка не найдена.');
  if (process.example) throw new Error('Учебный снимок можно симулировать. Для публикации создайте процесс с этапами текущей воронки.');
  const issues = validateAutomation(process, funnel.stages.map(stage => stage.id), processFields(state, funnelId));
  if (issues.length) throw new Error(issues.map(issue => issue.message).join('\n'));
  const snapshot = structuredClone(process); delete snapshot.published; delete snapshot.publishedAt;
  const next = { ...process, published: snapshot, publishedAt: new Date().toISOString() };
  saveAutomation(state, funnelId, next, expected);
  return next;
}
