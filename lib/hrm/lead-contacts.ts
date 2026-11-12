import type { HrmState } from './model.ts';
import type { ContactKind } from './contact-actions.ts';
import { contactAction } from './contact-actions.ts';
import { idForKey } from './field-registry.ts';
import { importProjection } from './commands.ts';
import { visibleFields } from './selectors.ts';

export function contactReadOnlyReason(state: HrmState, leadId: number, kind: ContactKind): string | null {
  const record = state.leads[leadId];
  if (!record?.active || record.technical || record.archived || record.closureReason === 'transferred') return 'Контакт доступен только для просмотра.';
  const fieldId = idForKey(kind), definition = state.definitions[fieldId];
  if (!definition || definition.retired) return 'Поле контакта недоступно.';
  if (state.candidates[record.candidateId]?.values[fieldId]?.confirmed) return 'Подтверждённый контакт доступен только для просмотра.';
  return null;
}

export function saveLeadContact(state: HrmState, leadId: number, kind: ContactKind, input: string, expected: string) {
  const reason = contactReadOnlyReason(state, leadId, kind);
  if (reason) throw new Error(reason);
  const record = state.leads[leadId], fieldId = idForKey(kind);
  const before = String(state.candidates[record.candidateId].values[fieldId]?.value ?? '');
  if (before !== expected) throw new Error('Контакт уже изменён. Закройте и откройте редактор заново.');
  const value = input.trim();
  if (value && kind !== 'max' && !contactAction(kind, value).href) throw new Error('Введите корректный контакт.');
  if (!value && visibleFields(state, record).some(field => field.definition.id === fieldId && field.required)) throw new Error('Обязательный контакт нельзя удалить.');
  if (before === value) return;
  importProjection(state, { id: leadId, [kind]: value });
  state.events.unshift({ id: crypto.randomUUID(), personId: record.candidateId, type: 'fields', categories: ['fields'],
    date: new Date().toISOString(), author: 'Анна Смирнова', title: 'Изменены данные',
    changes: [{ field: state.definitions[fieldId].label, before, after: value }] });
}
