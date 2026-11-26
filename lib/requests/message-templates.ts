export type MessageTemplate = { id: string; name: string; text: string };

export const messageTemplatesKey = 'hrm.message-templates.v1';

export const defaultMessageTemplates: MessageTemplate[] = [
  { id: 'interview', name: 'Приглашение на интервью', text: 'Здравствуйте, {{candidate_name}}! Хотим пригласить вас на интервью по вакансии «{{vacancy_title}}». Подскажите, пожалуйста, в какие дни и часы вам удобно созвониться?' },
  { id: 'follow-up', name: 'Уточнение по отклику', text: 'Здравствуйте! Спасибо за отклик. Подскажите, пожалуйста, когда вы готовы приступить к работе?' },
];

export function readMessageTemplates(): MessageTemplate[] {
  const saved = JSON.parse(localStorage.getItem(messageTemplatesKey) || 'null') as MessageTemplate[] | null;
  if (!Array.isArray(saved)) return defaultMessageTemplates;
  const extra = saved.filter(item => item?.id && item.name && item.text && !defaultMessageTemplates.some(template => template.id === item.id));
  const known = defaultMessageTemplates.map(template => saved.find(item => item.id === template.id) ?? template);
  return [...known, ...extra];
}
