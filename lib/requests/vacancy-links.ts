import { HIRING_DEMO_ID } from '@/lib/automation/hiring-demo';
import { OFFICE_HIRING_ID } from '@/lib/automation/office-hiring';

export const requestsStorageKey = 'hrm.requests.local-hr.v1';
export const deletedVacanciesKey = 'hrm.deleted-vacancies.v1';
const retiredDemoVacancyId = 'example-upi-projects-vacancy';

export const demoVacancyFunnels: Record<string, string> = {
  'example-upi-vacancy': OFFICE_HIRING_ID,
  'example-ssr-backend-vacancy': HIRING_DEMO_ID,
  'example-ssr-qa-vacancy': 'mass',
};

const demoVacancyTitles: Record<string, string> = {
  'example-upi-vacancy': 'Младший специалист по отчётности',
  'example-ssr-backend-vacancy': 'Младший backend-разработчик',
  'example-ssr-qa-vacancy': 'Младший специалист по тестированию',
};

export function dropRetiredDemoVacancy<T extends { id?: string }>(records: T[]) {
  const kept = records.filter(item => item.id !== retiredDemoVacancyId);
  if (kept.length !== records.length && typeof window !== 'undefined') {
    try {
      const stored = JSON.parse(localStorage.getItem(requestsStorageKey) || '[]') as { id?: string }[];
      if (stored.some(item => item.id === retiredDemoVacancyId)) {
        localStorage.setItem(requestsStorageKey, JSON.stringify(stored.filter(item => item.id !== retiredDemoVacancyId)));
      }
      localStorage.removeItem('hrm.vacancy-workspace.' + retiredDemoVacancyId);
    } catch { /* клетка останется свободной в текущем списке */ }
  }
  return kept;
}

export type VacancyLink = { id: string; title: string; funnelId?: string };

export function readVacancyLinks(): VacancyLink[] {
  if (typeof window === 'undefined') return [];
  try {
    const records = dropRetiredDemoVacancy(JSON.parse(localStorage.getItem(requestsStorageKey) || '[]') as {
      id?: string; kind?: string; funnelId?: string; request?: { position?: string };
    }[]);
    const deleted = new Set(JSON.parse(localStorage.getItem(deletedVacanciesKey) || '[]') as string[]);
    const links = new Map<string, VacancyLink>();
    for (const item of records) {
      if (item.kind !== 'vacancy' || !item.id || deleted.has(item.id)) continue;
      links.set(item.id, {
        id: item.id,
        title: item.request?.position?.trim() || demoVacancyTitles[item.id] || 'Вакансия',
        funnelId: item.funnelId || demoVacancyFunnels[item.id],
      });
    }
    for (const [id, funnelId] of Object.entries(demoVacancyFunnels)) {
      if (!deleted.has(id) && !links.has(id)) links.set(id, { id, title: demoVacancyTitles[id], funnelId });
    }
    return [...links.values()];
  } catch {
    return Object.entries(demoVacancyFunnels).map(([id, funnelId]) => ({ id, title: demoVacancyTitles[id], funnelId }));
  }
}
