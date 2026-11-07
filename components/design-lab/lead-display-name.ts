import { makeLeads, type Lead } from '../../app/proto/lidy/crud-lidov/data.ts';
import { HRM_PROGRAMS } from '../../lib/hrm/programs.ts';

// Full names for the legacy demo fixtures only. User-entered names are kept as stored.
const femaleNames = new Set(['Екатерина', 'Ольга', 'Анастасия', 'Ирина', 'Татьяна', 'Юлия']);
const demoPatronymics: Record<string, [string, string]> = {
  'Б.': ['Борисович', 'Борисовна'],
  'В.': ['Викторович', 'Викторовна'],
  'Г.': ['Георгиевич', 'Георгиевна'],
  'Д.': ['Дмитриевич', 'Дмитриевна'],
  'Е.': ['Евгеньевич', 'Евгеньевна'],
  'Ж.': ['Жоресович', 'Жоресовна'],
};
const demoNames = new Map<string, string>();
for (let variant = 0; variant < HRM_PROGRAMS.length; variant++) {
  for (const lead of makeLeads(variant)) {
    const [firstName, lastName, initial] = lead.name.split(' ');
    const gender = femaleNames.has(firstName) ? 1 : 0;
    const middleName = demoPatronymics[initial]?.[gender] ?? ['Сергеевич', 'Сергеевна'][gender];
    demoNames.set(`${lead.id}:${lead.name}`, `${lastName} ${firstName} ${middleName}`);
  }
}
// Additional seeded duplicate examples use name-first order.
for (const [id, name, fullName] of [
  [1301, 'Иван Петров', 'Петров Иван'],
  [1302, 'Иван Сергеевич Петров', 'Петров Иван Сергеевич'],
  [1303, 'Марина Соколова', 'Соколова Марина'],
  [1304, 'Марина Андреевна Соколова', 'Соколова Марина Андреевна'],
  [1305, 'Алексей Волков', 'Волков Алексей'],
  [1306, 'Алексей Николаевич Волков', 'Волков Алексей Николаевич'],
  [1310, 'Дмитрий Никитин', 'Никитин Дмитрий'],
  [1311, 'Дмитрий Алексеевич Никитин', 'Никитин Дмитрий Алексеевич'],
  [1307, 'Ольга Миронова', 'Миронова Ольга'],
] as const) demoNames.set(`${id}:${name}`, fullName);

export function leadDisplayName(lead: Pick<Lead, 'id' | 'name'>): string {
  return demoNames.get(`${lead.id}:${lead.name}`) ?? lead.name.trim().replace(/\s+/g, ' ');
}
