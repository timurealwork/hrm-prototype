import type { Lead } from '../crud-lidov/data';

export const categories = [
  { id: 'fields', title: 'Поля' },
  { id: 'stage', title: 'Этапы' },
  { id: 'owner', title: 'Ответственные' },
  { id: 'comment', title: 'Комментарии' },
  { id: 'system', title: 'Системные' },
] as const;
export type Category = typeof categories[number]['id'];
export type HistoryFilter = Category[] | null;
export type HistoryDateRange = { from: string; to: string };
const historyDateFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' });
export function historyDateKey(date: string) {
  const parts = historyDateFormat.formatToParts(new Date(date));
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)!.value).join('-');
}
export type Change = { field: string; before: string | string[]; after: string | string[]; kind?: 'tags' | 'stage' | 'owner' };
export type HistoryEvent = {
  id: string; personId: number; originCandidateId?: number; attemptId?: string; process?: string; attempt?: number;
  type: 'fields' | 'added' | 'stage' | 'excluded' | 'restored' | 'owner' | 'comment-added' | 'comment-edited' | 'comment-deleted' | 'merged' | 'attempt-archived' | 'automation-stopped' | 'transferred';
  categories: Category[]; date: string; author: string; title: string;
  changes?: Change[]; text?: string; reason?: string; operationId?: string; commentId?: string; details?: string[];
  transfer?: { sourceLeadId: number; targetLeadId: number; sourceFunnelId: string; targetFunnelId: string; sourceStageId: string; targetStageId: string; sourceProgramId: string; targetProgramId: string };
};
export type SavedComment = { id: string; personId: number; attemptId: string; author: string; date: string; text: string };
export type ArchivedAttempt = { id: number; attemptId: string; process: string; stage: string; owner: string; reason: string; snapshot: Record<string, string>; automation: string };
export type MergeResult = { results?: MergeResult[]; id: string; personId: number; author: string; date: string; result: Record<string, string>; attempts: ArchivedAttempt[] };
export type Scenario = 'normal' | 'loading' | 'error' | 'empty' | 'filtered-empty' | 'more-error' | 'merge-error' | 'comments-empty';
export const scenarios: { id: Scenario; title: string }[] = [
  { id: 'normal', title: 'Обычная история' }, { id: 'loading', title: 'Загрузка истории' },
  { id: 'error', title: 'Ошибка истории и повтор' }, { id: 'empty', title: 'Нет истории' },
  { id: 'filtered-empty', title: 'Нет совпадений по типам' }, { id: 'more-error', title: 'Ошибка следующей порции' },
  { id: 'merge-error', title: 'Результат объединения недоступен' }, { id: 'comments-empty', title: 'Нет комментариев' },
];
export const attemptIdOf = (lead: Pick<Lead, 'id'>) => `participation-${lead.id}`;
export function createLeadComment(lead: Pick<Lead, 'id' | 'process'>, text: string, author: string, date = new Date().toISOString()): { comment: SavedComment; event: HistoryEvent } {
  const content = text.trim();
  if (!content) throw new Error('Введите текст комментария.');
  const id = `local-comment-${crypto.randomUUID()}`;
  const comment: SavedComment = { id, personId: lead.id, attemptId: attemptIdOf(lead), author, date, text: content };
  const event: HistoryEvent = { id: `${id}-added`, personId: lead.id, attemptId: comment.attemptId, process: lead.process, attempt: 1, type: 'comment-added', categories: ['comment'], date, author, title: 'Комментарий добавлен', commentId: id, text: content };
  return { comment, event };
}
export const showValue = (value: string | string[]) => (Array.isArray(value) ? value.join(', ') : value) || 'Не заполнено';
export const eventContext = (event: HistoryEvent) => event.process ? event.process : 'Данные кандидата · все процессы';
export const dateLabel = (date: string) => new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(date));
export function shortAuthor(author: string) {
  if (author === 'Автор неизвестен' || author === 'Система') return author;
  const parts = author.split(' ');
  return parts.length === 2 ? `${parts[1]} ${parts[0][0]}.` : author;
}
export function toggleCategory(filter: HistoryFilter, category: Category): HistoryFilter {
  return filter === null ? [category] : filter.includes(category) ? filter.filter(c => c !== category) : [...filter, category];
}
export function selectHistory(events: HistoryEvent[], personId: number, filter: HistoryFilter = null, limit = 50, dateRange: HistoryDateRange = { from: '', to: '' }) {
  const matched = events.filter(e => {
    if (e.personId !== personId || (filter !== null && !e.categories.some(c => filter.includes(c)))) return false;
    if (!dateRange.from && !dateRange.to) return true;
    const day = historyDateKey(e.date);
    return (!dateRange.from || day >= dateRange.from) && (!dateRange.to || day <= dateRange.to);
  })
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { events: matched.slice(0, limit), total: matched.length, hasMore: matched.length > limit };
}
export function currentComments(comments: SavedComment[], personId: number, attemptId: string) {
  return comments.filter(c => c.personId === personId && c.attemptId === attemptId).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
export function hasDetails(event: HistoryEvent) {
  return Boolean(event.text || event.reason || event.operationId || event.details?.length || (event.changes && (event.changes.length > 1 || event.changes.some(c => c.kind === 'tags' || showValue(c.before).length + showValue(c.after).length > 85))));
}
export function changeSummary(change: Change) {
  if (change.kind === 'tags' && Array.isArray(change.before) && Array.isArray(change.after)) {
    const count = change.before.filter(v => !change.after.includes(v)).length + change.after.filter(v => !change.before.includes(v)).length;
    if (count > 2) return `${change.field}: изменено ${count}`;
  }
  const compact = (value: string | string[]) => { const text = showValue(value); return text.length > 65 ? `${text.slice(0, 65)}…` : text; };
  return `${change.field}: ${compact(change.before)} → ${compact(change.after)}`;
}

/** Снимки успешных действий CRUD: одно сохранение — одно событие, пустое — ни одного. */
export function eventFromLeadChange(before: Lead | undefined, after: Lead, action = 'fields', comment = '', date = new Date().toISOString()): HistoryEvent | null {
  const names: Partial<Record<keyof Lead, string>> = { name: 'ФИО', phone: 'Телефон', email: 'Email', telegram: 'Telegram', city: 'Город', source: 'Источник', tags: 'Теги', stage: 'Этап', owner: 'Ответственный', reason: 'Причина архива' };
  const changes = (Object.keys(names) as (keyof Lead)[]).flatMap(key => {
    const old = before?.[key] ?? '';
    const next = after[key];
    if (JSON.stringify(old) === JSON.stringify(next)) return [];
    return [{ field: names[key]!, before: Array.isArray(old) ? old.map(String) : String(old), after: Array.isArray(next) ? next.map(String) : String(next), kind: key === 'stage' || key === 'owner' || key === 'tags' ? key : undefined } satisfies Change];
  });
  if (before && !changes.length && before.archived === after.archived) return null;
  const type = !before ? 'added' : action === 'restore' || (before.archived && !after.archived) ? 'restored' : ['exclude', 'delete'].includes(action) || (!before.archived && after.archived) ? 'excluded' : changes.every(c => c.field === 'Этап') ? 'stage' : changes.every(c => c.field === 'Ответственный') ? 'owner' : 'fields';
  const categorySet = new Set<Category>(changes.map(c => c.field === 'Этап' ? 'stage' : c.field === 'Ответственный' ? 'owner' : 'fields'));
  if (type === 'added') categorySet.add('system');
  return { id: `local-${after.id}-${date}`, personId: after.id, attemptId: attemptIdOf(after), process: after.process, attempt: 1,
    type, categories: [...categorySet], date, author: 'Анна Смирнова',
    title: ({ added: 'Добавлен в процесс', restored: 'Возвращён в работу', excluded: 'Исключён из процесса', stage: 'Этап изменён', owner: 'Ответственный изменён', fields: 'Изменены данные' })[type],
    changes, text: comment || undefined, reason: type === 'excluded' ? after.reason : undefined,
    details: type === 'added' ? [`Начальный этап: ${after.stage}`, `Процесс: ${after.process}`] : undefined,
  };
}
