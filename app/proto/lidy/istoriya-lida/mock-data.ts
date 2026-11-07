import type { Lead } from '../crud-lidov/data';
import { attemptIdOf, type HistoryEvent, type MergeResult, type SavedComment } from './model.ts';

const originalComment = 'Встреча в четверг. Кандидат просит уточнить время.';
const longComment = 'Кандидат подтвердил интерес к вакансии и готов обсудить график работы.\nПредпочитает первую половину дня. Просит заранее прислать адрес офиса и список документов.\nОпыт работы — три года, может выйти после завершения текущего проекта. Договорились вернуться с обратной связью в пятницу.';
const deletedComment = 'Черновая заметка: повторно проверить удобное время звонка.';
const addressComment = 'Адрес отправлен. Ждём подтверждения встречи.';
const otherComment = 'Отдельный комментарий другого процесса.';

/** Хронологическая цепочка в прошлом, завершённая текущим снимком человека CRUD. */
export function makeHistory(lead: Lead): { events: HistoryEvent[]; comments: SavedComment[]; merge: MergeResult } {
  const personId = lead.id;
  const operationId = `merge-${personId}-01`;
  const otherProcess = lead.process === 'Массовый подбор' ? 'Офисная команда' : 'Массовый подбор';
  const otherAttempt = { process: otherProcess, attempt: 2, attemptId: `other-${personId}-2` };
  const common = { process: undefined, attempt: undefined, attemptId: undefined };
  const middleCity = lead.city === 'Тверь' ? 'Москва' : 'Тверь';
  const middleOwner = lead.owner === 'Дмитрий Волков' ? 'Мария Соколова' : 'Дмитрий Волков';
  const commentId = `comment-${personId}-1`;
  const deletedId = `comment-${personId}-deleted`;
  const secondId = `comment-${personId}-2`;
  const otherId = `comment-${personId}-other`;
  // Здесь порядок от старых к новым; ниже он разворачивается для продуктовой ленты.
  const templates: Partial<HistoryEvent>[] = [
    { type: 'added', categories: ['system'], title: 'Добавлен в процесс', details: [`Процесс: ${otherProcess}`, 'Начальный этап: Новый'], ...otherAttempt },
    { type: 'owner', categories: ['owner'], title: 'Ответственный изменён', changes: [{ field: 'Ответственный', before: '', after: 'Анна Смирнова', kind: 'owner' }] },
    { type: 'owner', categories: ['owner'], title: 'Ответственный изменён', changes: [{ field: 'Ответственный', before: 'Анна Смирнова', after: middleOwner, kind: 'owner' }] },
    { type: 'stage', categories: ['stage'], title: 'Этап изменён', changes: [{ field: 'Этап', before: 'Новый', after: 'Первый контакт', kind: 'stage' }] },
    { type: 'stage', categories: ['stage'], title: 'Этап изменён', changes: [{ field: 'Этап', before: 'Первый контакт', after: 'Собеседование', kind: 'stage' }], text: 'Согласовали встречу в пятницу в 11:00.' },
    { type: 'excluded', categories: ['stage'], title: 'Исключён из процесса', changes: [{ field: 'Этап', before: 'Собеседование', after: 'Архив', kind: 'stage' }], reason: 'Отказ кандидата', text: 'График не подошёл. Можно связаться при открытии дневной смены.' },
    { type: 'restored', categories: ['stage'], title: 'Возвращён в работу', changes: [{ field: 'Этап', before: 'Архив', after: 'Первый контакт', kind: 'stage' }], details: ['Возврат после открытия дневной смены. Прежний архивный этап: Архив.'] },
    { type: 'comment-added', categories: ['comment'], title: 'Комментарий добавлен', commentId: deletedId, text: deletedComment },
    { type: 'comment-deleted', categories: ['comment'], title: 'Комментарий удалён', commentId: deletedId, text: deletedComment, details: ['Удалённый комментарий сохранён только в истории.'] },
    { type: 'comment-added', categories: ['comment'], title: 'Комментарий добавлен', commentId, text: originalComment },
    { type: 'comment-edited', categories: ['comment'], title: 'Комментарий изменён', commentId, changes: [{ field: 'Текст комментария', before: originalComment, after: longComment }], details: ['Изменён комментарий о встрече.'] },
    { type: 'comment-added', categories: ['comment'], title: 'Комментарий добавлен', commentId: secondId, text: addressComment, author: 'Дмитрий Волков' },
    { type: 'comment-added', categories: ['comment'], title: 'Комментарий добавлен', commentId: otherId, text: otherComment, author: 'Мария Соколова', ...otherAttempt },
    { type: 'fields', categories: ['fields'], title: 'Теги изменены', changes: [{ field: 'Теги', before: ['Повторный контакт', 'Есть опыт', 'Сменный график', 'Вечерняя смена'], after: [...lead.tags], kind: 'tags' }] },
    { type: 'fields', categories: ['fields'], title: 'Пожелания к работе изменены', changes: [{ field: 'Пожелания к работе', before: '', after: longComment }], ...common },
    { type: 'fields', categories: ['fields'], title: 'Предпочтительный канал связи изменён', author: 'Автор неизвестен', changes: [{ field: 'Канал связи', before: 'Email', after: 'Телефон' }], ...common },
    { type: 'fields', categories: ['fields'], title: 'Telegram изменён', changes: [{ field: 'Telegram', before: '', after: lead.telegram }], ...common },
    { type: 'fields', categories: ['fields'], title: 'Изменены данные · 3 поля', changes: [{ field: 'Телефон', before: lead.phone ? '' : '+7 900 555-44-33', after: lead.phone }, { field: 'Email', before: 'candidate@example.ru', after: lead.email }, { field: 'Город', before: middleCity === 'Москва' ? 'Казань' : 'Москва', after: middleCity }] },
    // Смешанное сохранение проверяет OR-фильтр и завершает данные актуальным снимком.
    { type: 'fields', categories: ['fields', 'owner'], title: 'Изменены данные · 2 поля', changes: [{ field: 'Источник', before: lead.source === 'hh.ru' ? 'Рекомендация' : 'hh.ru', after: lead.source }, { field: 'Ответственный', before: middleOwner, after: lead.owner, kind: 'owner' }] },
    { type: 'fields', categories: ['fields'], title: 'Город изменён', changes: [{ field: 'Город', before: middleCity, after: lead.city }] },
  ];
  // Участие завершается тем же этапом, что и текущая карточка. Возврат уже привёл на Первый контакт.
  if (lead.stage !== 'Первый контакт') templates.push({
    type: lead.archived ? 'excluded' : 'stage', categories: ['stage'], title: lead.archived ? 'Исключён из процесса' : 'Этап изменён',
    changes: [{ field: 'Этап', before: 'Первый контакт', after: lead.stage, kind: 'stage' }],
    reason: lead.archived ? lead.reason : undefined,
  });
  templates.push(
    { type: 'merged', categories: ['system'], title: 'Карточки объединены', operationId, details: [`Исходные ID: #${90000 + personId}, #${91000 + personId}`, `Итоговый ID: #${personId}`, `Операция: ${operationId}`] },
    { type: 'attempt-archived', categories: ['system', 'stage'], title: 'Лид сохранён в архиве после объединения', operationId, reason: 'Дублирующее участие после объединения карточек', ...otherAttempt, changes: [{ field: 'Этап', before: 'Новый', after: 'Архив после объединения', kind: 'stage' }] },
  );
  const early: Partial<HistoryEvent>[] = Array.from({ length: 68 - templates.length }, (_, index) => index === 0
    ? { type: 'added', categories: ['system'], title: 'Добавлен в процесс', details: [`Процесс: ${lead.process}`, 'Начальный этап: Новый', 'Первое участие в подборе.'] }
    : { type: 'fields', categories: ['fields'], title: 'Уточнены данные кандидата', changes: [{ field: 'Удобное время звонка', before: `${9 + (index - 1) % 4}:00`, after: `${9 + index % 4}:00` }] });
  // Максимум — 20 октября, 14:35 МСК. Любое живое действие 21 октября окажется выше seed.
  const events = [...early, ...templates].map<HistoryEvent>((template, index) => ({
    id: `event-${personId}-${String(index).padStart(3, '0')}`, personId, process: lead.process, attemptId: attemptIdOf(lead), attempt: 1,
    type: 'fields', categories: ['fields'], title: '', author: 'Анна Смирнова',
    date: new Date(Date.UTC(2026, 9, 20, 11, 35) - (67 - index) * 3_600_000).toISOString(), ...template,
  })).reverse();
  const commentDate = (id: string) => events.find(e => e.commentId === id)!.date;
  const comments: SavedComment[] = [
    { id: commentId, personId, attemptId: attemptIdOf(lead), author: 'Анна Смирнова', date: commentDate(commentId), text: longComment },
    { id: secondId, personId, attemptId: attemptIdOf(lead), author: 'Дмитрий Волков', date: commentDate(secondId), text: addressComment },
    { id: otherId, personId, attemptId: otherAttempt.attemptId, author: 'Мария Соколова', date: commentDate(otherId), text: otherComment },
  ];
  const merge: MergeResult = { id: operationId, personId, author: 'Анна Смирнова', date: events.find(e => e.type === 'merged')!.date,
    result: { Кандидат: lead.name, ID: `#${lead.id}`, Телефон: lead.phone || 'Не заполнено', Email: lead.email || 'Не заполнено', Город: lead.city, Ответственный: lead.owner || 'Не заполнено', Этап: lead.stage },
    attempts: [90000 + personId, 91000 + personId].map((id, index) => ({ id, attemptId: index ? `old-${personId}-1` : otherAttempt.attemptId, process: index ? lead.process : otherProcess,
      stage: 'Новый', owner: index ? 'Дмитрий Волков' : 'Мария Соколова', reason: 'Дублирующее участие после объединения карточек',
      snapshot: { Кандидат: lead.name, Телефон: index ? '+7 900 555-44-33' : '+7 900 123-45-67', Email: index ? 'old@example.ru' : 'office@example.ru', Город: index ? 'Тверь' : 'Москва', Источник: index ? 'hh.ru' : 'Рекомендация', Теги: index ? 'Есть опыт' : 'Повторный контакт' },
      automation: 'Карточка сохранена в архиве. Сведения об остановке автоматизации отсутствуют.',
    })),
  };
  return { events, comments, merge };
}
