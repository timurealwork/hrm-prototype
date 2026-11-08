import type { HrmState } from '../hrm/model.ts';
import { funnelCatalog } from '../hrm/funnels.ts';
import { ensureProgramFunnels } from '../hrm/seed.ts';
import type { Automation } from './model.ts';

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
  saved.automations = [
    ...(saved.automations ?? []).filter((item) => item.id !== process.id),
    structuredClone(process),
  ];
  saved.updatedAt = new Date().toISOString();
}
