import { fields as libraryFields } from '../../app/proto/kartochka-kandidata/biblioteka-poley/data.ts';
import { employmentFields } from '../../app/proto/lidy/crud-lidov/employment.ts';
import type { FieldDefinition } from './model.ts';
const personal = new Set(['name', 'birthDate', 'gender', 'phone', 'email', 'telegram', 'max', 'city', 'region', 'candidateType', 'source', 'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm']);
// Явные соответствия старых ключей: переименование поля не меняет его идентичность.
const legacyIds: Record<string, string> = { name: 'system:name', email: 'f019', phone: 'f016', telegram: 'f020', birthDate: 'f006', gender: 'f007', inn: 'f031', snils: 'f032', housingRequired: 'f063', passportPhoto: 'f037', passportRegistration: 'f038', innScan: 'f039', snilsScan: 'f040', employmentRecord: 'f042', experience: 'f047' };
export const idForKey = (key: string) => legacyIds[key] ?? 'system:' + key;
export const typeForLibrary = (type: string): FieldDefinition['type'] => type.includes(' или ') ? 'text' : type.includes('файл') && !type.includes('да/нет') ? 'file' : type.includes('да/нет') ? 'boolean' : type.includes('число') ? 'number' : type.includes('дата') ? 'date' : type.includes('список') ? 'enum' : 'text';
export function makeDefinitions(): Record<string, FieldDefinition> {
  const definitions: Record<string, FieldDefinition> = Object.fromEntries(libraryFields.map(f => [f.id, { id: f.id, key: 'library:' + f.id, label: f.title, type: typeForLibrary(f.type), scope: 'lead', source: '1c', section: f.group } satisfies FieldDefinition]));
  for (const field of employmentFields) {
    const id = idForKey(field.key);
    definitions[id] = { ...definitions[id], ...field, id, scope: personal.has(field.key) ? 'candidate' : 'lead', source: id.startsWith('f') ? '1c' : 'system' };
  }
  for (const [key, label] of Object.entries({ name: 'ФИО', source: 'Источник', tags: 'Теги', experience: 'Опыт работы', utmSource: 'UTM Source', utmMedium: 'UTM Medium', utmCampaign: 'UTM Campaign', utmContent: 'UTM Content', utmTerm: 'UTM Term' })) {
    const id = idForKey(key);
    definitions[id] = { ...definitions[id], id, key, label, type: 'text', scope: personal.has(key) ? 'candidate' : 'lead', source: id.startsWith('f') ? '1c' : 'system', section: key.startsWith('utm') || key === 'source' ? 'Источник и атрибуция' : 'Основное' };
  }
  return definitions;
}
const templateAliases: Record<string, string> = { 'ФИО': 'name', 'Эл. почта': 'email', 'Опыт работы': 'experience', 'Паспорт: скан': 'passportPhoto', 'Адрес регистрации': 'registrationAddress', 'Комментарий HR': 'comment', 'СНИЛС': 'snils', 'ИНН': 'inn' };
export function definitionForLabel(definitions: Record<string, FieldDefinition>, label: string) {
  const key = templateAliases[label];
  return key ? definitions[idForKey(key)] : Object.values(definitions).find(f => f.label === label);
}
