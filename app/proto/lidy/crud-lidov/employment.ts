import { labels, owners, sources, type Column, type Lead } from './data.ts';

export const EMPLOYMENT_PROCESS = 'Трудоустройство РФ';
export const employmentStages = ['Не загрузили', 'Ожидают модерации', 'Правки в документах', 'Правки у рекрутёра', 'На проверке СС', 'На проверке в 1С', 'Утверждены', 'Не утверждены'] as const;
export const documentStates = ['Нет документов', 'Неполный комплект', 'С замечаниями', 'Полный комплект'] as const;
export const transferStatuses = ['Не отправляли', 'Проверка', 'Отправляется', 'Отправлено', 'Ошибка'] as const;
export type EmploymentStage = typeof employmentStages[number];
export type DocumentState = typeof documentStates[number];
export type TransferStatus = typeof transferStatuses[number];
export type DemoDocument = { name: string; url?: string; remark?: string };
export type Education = { id: string; kind: string; document?: DemoDocument };
export type EmploymentData = {
  stage: EmploymentStage; documentState: DocumentState; transferStatus: TransferStatus;
  excluded: boolean; exclusionReason: string; exclusionType: string; exclusionComment: string; previousStage?: EmploymentStage;
  passportSeries: string; passportNumber: string; passportIssuer: string; passportIssueDate: string; passportCode: string; registrationDate: string;
  registrationAddress: string; actualAddress: string; addressesMatch: boolean; birthPlace: string; residencePlace: string;
  passportPhoto?: DemoDocument; passportRegistration?: DemoDocument; snils: string; snilsScan?: DemoDocument; inn: string; innScan?: DemoDocument;
  education: Education[]; housingRequired: boolean; employmentRecord?: DemoDocument; criminalCertificate?: DemoDocument; narcologistCertificate?: DemoDocument; psychiatristCertificate?: DemoDocument;
  hasAdditionalContact: boolean; contactRelation: string; contactSurname: string; contactFirstName: string; contactPatronymic: string; contactPhone: string;
  consentScan?: DemoDocument; dataConfirmed: boolean; policyAccepted: boolean; consentAccepted: boolean;
  additionalDocumentsRequested: boolean; additionalDocument?: DemoDocument; additionalDocumentComment: string;
  comment: string; transferError: string; transferAttempts: number; demoFailOnce: boolean; lastActivity: string;
};
export type EmploymentAction = 'return' | 'send-ss' | 'send-1c' | 'transfer-start' | 'transfer-success' | 'transfer-error' | 'approve' | 'reject' | 'resume' | 'exclude' | 'restore';
export type EmploymentActionPayload = { reason?: string; requestDocuments?: boolean; exclusionReason?: string; comment?: string; error?: string };
export const employmentActionLabels: Record<EmploymentAction, string> = { return: 'На доработку', 'send-ss': 'Отправить СС', 'send-1c': 'Отправить в 1С', 'transfer-start': 'Отправить пакет', 'transfer-success': 'Передано в 1С', 'transfer-error': 'Ошибка передачи', approve: 'Утверждено', reject: 'Не утверждено', resume: 'Возобновить', exclude: 'Исключить из ТУ', restore: 'Восстановить' };
export const exclusionReasons = ['Перестали выходить на связь', 'Инактив 3 дня', 'Страна', 'Некорректный номер', 'Другое', 'Пол', 'Возраст', 'Состояние здоровья', 'Спам'] as const;
export function exclusionType(reason: string) { return (['Пол', 'Возраст', 'Состояние здоровья', 'Спам'] as string[]).includes(reason) ? 'Чёрный список' : 'Отказ'; }
export const educationKinds = ['Аттестат', 'Диплом СПО', 'Диплом бакалавра', 'Диплом специалиста', 'Диплом магистра', 'Дополнительное или профессиональное образование'];
export const educationEntryFields = [{ key: 'kind', label: 'Вид документа об образовании' }, { key: 'document', label: 'Скан документа об образовании' }] as const;
export type EmploymentFieldType = 'text' | 'masked' | 'date' | 'enum' | 'choice' | 'boolean' | 'file' | 'comment' | 'repeat' | 'number';
export type EmploymentField = { key: string; label: string; type: EmploymentFieldType; section: string; options?: readonly string[]; mask?: string; common?: boolean; optional?: boolean };
const f = (key: string, label: string, type: EmploymentFieldType, section: string, extra: Partial<EmploymentField> = {}): EmploymentField => ({ key, label, type, section, ...extra });
export const employmentFields: EmploymentField[] = [
  f('surname', 'Фамилия', 'text', 'Личные данные', { common: true }), f('firstName', 'Имя', 'text', 'Личные данные', { common: true }), f('patronymic', 'Отчество', 'text', 'Личные данные', { common: true, optional: true }),
  f('birthDate', 'Дата рождения', 'date', 'Личные данные', { common: true }), f('gender', 'Пол', 'choice', 'Личные данные', { common: true, options: ['Мужской', 'Женский'] }),
  f('phone', 'Телефон', 'masked', 'Личные данные', { common: true, mask: '+7 XXX XXX-XX-XX' }), f('telegram', 'Telegram', 'text', 'Личные данные', { common: true }), f('email', 'Email', 'text', 'Личные данные', { common: true }),
  f('passportSeries', 'Серия паспорта', 'masked', 'Удостоверение личности', { mask: 'XX XX' }), f('passportNumber', 'Номер паспорта', 'masked', 'Удостоверение личности', { mask: 'XXXXXX' }),
  f('passportIssuer', 'Кем выдан', 'text', 'Удостоверение личности'), f('passportIssueDate', 'Дата выдачи', 'date', 'Удостоверение личности'), f('passportCode', 'Код подразделения', 'masked', 'Удостоверение личности', { mask: 'XXX-XXX' }),
  f('registrationDate', 'Дата регистрации', 'date', 'Удостоверение личности'), f('registrationAddress', 'Адрес постоянной регистрации', 'text', 'Удостоверение личности'), f('actualAddress', 'Адрес фактического проживания', 'text', 'Удостоверение личности'),
  f('addressesMatch', 'Адреса совпадают', 'boolean', 'Удостоверение личности'), f('birthPlace', 'Место рождения', 'text', 'Удостоверение личности'), f('residencePlace', 'Место проживания', 'text', 'Удостоверение личности'),
  f('passportPhoto', 'Паспорт с фотографией', 'file', 'Удостоверение личности'), f('passportRegistration', 'Паспорт с пропиской', 'file', 'Удостоверение личности'),
  f('snils', 'Номер СНИЛС', 'masked', 'Удостоверение личности', { mask: 'XXX-XXX-XXX XX' }), f('snilsScan', 'Скан СНИЛС', 'file', 'Удостоверение личности'), f('inn', 'Номер ИНН', 'masked', 'Удостоверение личности', { mask: 'XXXXXXXXXXXX' }), f('innScan', 'Скан ИНН', 'file', 'Удостоверение личности'),
  f('education', 'Образование', 'repeat', 'Образование'),
  f('housingRequired', 'Необходимо предоставление жилья', 'boolean', 'Трудоустройство'), f('employmentRecord', 'Выписка о трудовой деятельности', 'file', 'Трудоустройство'), f('criminalCertificate', 'Справка об отсутствии судимости', 'file', 'Трудоустройство'), f('narcologistCertificate', 'Справка нарколога', 'file', 'Трудоустройство'), f('psychiatristCertificate', 'Справка психиатра', 'file', 'Трудоустройство'),
  f('hasAdditionalContact', 'Есть дополнительный контакт', 'boolean', 'Дополнительное контактное лицо'), f('contactRelation', 'Степень родства', 'enum', 'Дополнительное контактное лицо', { options: ['Отец', 'Мать', 'Опекун'] }),
  f('contactSurname', 'Фамилия контактного лица', 'text', 'Дополнительное контактное лицо'), f('contactFirstName', 'Имя контактного лица', 'text', 'Дополнительное контактное лицо'), f('contactPatronymic', 'Отчество контактного лица', 'text', 'Дополнительное контактное лицо', { optional: true }), f('contactPhone', 'Телефон контактного лица', 'masked', 'Дополнительное контактное лицо', { mask: '+7 XXX XXX-XX-XX' }),
  f('consentScan', 'Скан согласия на обработку ПД', 'file', 'Соглашения'), f('dataConfirmed', 'Подтверждение корректности данных', 'boolean', 'Соглашения'), f('policyAccepted', 'Ознакомление с политикой обработки ПД', 'boolean', 'Соглашения'), f('consentAccepted', 'Согласие на обработку ПД', 'boolean', 'Соглашения'),
  f('additionalDocumentsRequested', 'Запрошены дополнительные документы', 'boolean', 'Дополнительные документы'), f('additionalDocument', 'Скан запрошенного документа', 'file', 'Дополнительные документы'), f('additionalDocumentComment', 'Комментарий к документу', 'comment', 'Дополнительные документы'),
  f('name', 'ФИО', 'text', 'Идентификация', { common: true }), f('id', 'ID', 'number', 'Идентификация', { common: true }), f('age', 'Возраст', 'number', 'Идентификация', { common: true }), f('hrTag', 'HR-метка', 'text', 'Идентификация', { common: true }),
  f('stage', 'Этап трудоустройства', 'enum', 'Процесс', { options: employmentStages }), f('owner', 'Ответственный HR', 'enum', 'Процесс', { common: true, options: ['Я', ...owners] }), f('directions', 'Направления', 'text', 'Процесс', { common: true }), f('comment', 'Комментарий', 'comment', 'Процесс', { common: true }), f('candidateType', 'Тип кандидата', 'text', 'Процесс', { common: true }),
  f('max', 'MAX', 'text', 'Контакты', { common: true }), f('region', 'Регион', 'text', 'География', { common: true }), f('city', 'Населённый пункт', 'text', 'География', { common: true }),
  f('created', 'Дата создания', 'date', 'Активность', { common: true }), f('lastActivity', 'Последняя активность', 'date', 'Активность'),
  f('excluded', 'Исключён из ТУ', 'boolean', 'Исключение'), f('exclusionReason', 'Причина исключения', 'enum', 'Исключение', { options: exclusionReasons }), f('exclusionType', 'Тип исключения', 'enum', 'Исключение', { options: ['Отказ', 'Чёрный список'] }),
  ...(['utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm'] as const).map(key => f(key, labels[key], 'text', 'Атрибуция', { common: true })),
  f('documentState', 'Состояние документов', 'enum', 'Специфические поля', { options: documentStates }), f('transferStatus', 'Передача в 1С', 'enum', 'Специфические поля', { options: transferStatuses }),
  f('source', 'Источник', 'enum', 'Атрибуция', { common: true, options: sources }), f('tags', 'Теги', 'text', 'Идентификация', { common: true }),
];
export const employmentColumns: Column[] = ['name', 'id', 'age', 'birthDate', 'hrTag', 'stage', 'directions', 'owner', 'comment', 'candidateType', 'phone', 'email', 'telegram', 'max', 'region', 'city', 'created', 'lastActivity', 'excluded', 'exclusionReason', 'exclusionType', 'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'utmTerm', 'documentState', 'transferStatus'];
export const employmentInitialColumns: Column[] = ['name', 'stage', 'owner', 'phone', 'documentState', 'transferStatus', 'lastActivity'];
export const employmentLabels = { ...labels, stage: 'Этап трудоустройства', owner: 'Ответственный HR', city: 'Населённый пункт' };

// Совместимое представление: CRUD использует «Имя Фамилия [Отчество]».
// Старые моки с полным отчеством во второй позиции читаем без изменения исходной строки.
export function getNameParts(name: string) {
  const [firstName = '', second = '', ...rest] = name.trim().split(/\s+/);
  const patronymic = /(?:ович|евич|овна|евна|ична)$/iu;
  if (rest.length === 1 && patronymic.test(second) && !patronymic.test(rest[0])) return { surname: rest[0], firstName, patronymic: second };
  return { surname: second, firstName, patronymic: rest.join(' ') };
}
export function patchNameParts(name: string, patch: Partial<ReturnType<typeof getNameParts>>) { const p = { ...getNameParts(name), ...patch }; return [p.firstName, p.surname, p.patronymic].filter(Boolean).join(' '); }
export function maskedValue(value: string, mask: string): string {
  let digits = value.replace(/\D/g, '');
  if (mask.startsWith('+7')) { if (digits.startsWith('7') || digits.startsWith('8')) digits = digits.slice(1); }
  const count = [...mask].filter(c => c === 'X').length; digits = digits.slice(0, count);
  if (!digits) return '';
  let i = 0, result = '';
  for (const char of mask) { if (char === 'X') { if (i >= digits.length) break; result += digits[i++]; } else { if (i >= digits.length && result) break; result += char; } }
  return result;
}
export function makeDemoDocument(label: string): DemoDocument { return { name: `${label}.txt`, url: `data:text/plain;charset=utf-8,${encodeURIComponent(`Документ: ${label}.`)}` }; }
export function makeEmployment(lead: Lead): EmploymentData {
  return { stage: 'Не загрузили', documentState: 'Нет документов', transferStatus: 'Не отправляли', excluded: false, exclusionReason: '', exclusionType: '', exclusionComment: '',
    passportSeries: '', passportNumber: '', passportIssuer: '', passportIssueDate: '', passportCode: '', registrationDate: '', registrationAddress: '', actualAddress: '', addressesMatch: false, birthPlace: '', residencePlace: '', snils: '', inn: '', education: [], housingRequired: false,
    hasAdditionalContact: false, contactRelation: '', contactSurname: '', contactFirstName: '', contactPatronymic: '', contactPhone: '', dataConfirmed: false, policyAccepted: false, consentAccepted: false,
    additionalDocumentsRequested: false, additionalDocumentComment: '', comment: '', transferError: '', transferAttempts: 0, demoFailOnce: false, lastActivity: lead.lastActivity ?? lead.created };
}
const requiredDocumentFields = ['passportPhoto', 'passportRegistration', 'innScan', 'snilsScan', 'employmentRecord', 'criminalCertificate', 'narcologistCertificate', 'psychiatristCertificate', 'consentScan'] as const;
export function packageDocuments(e: EmploymentData): { key: string; label: string; document?: DemoDocument }[] {
  return [...requiredDocumentFields.map(key => ({ key, label: employmentFields.find(f => f.key === key)!.label, document: e[key] })), ...e.education.map((item, i) => ({ key: `education-${item.id}`, label: `Документ об образовании ${i + 1}`, document: item.document })), ...(e.education.length ? [] : [{ key: 'education', label: 'Документ об образовании', document: undefined }]), ...(e.additionalDocumentsRequested ? [{ key: 'additionalDocument', label: 'Запрошенный дополнительный документ', document: e.additionalDocument }] : [])];
}
/** Общий пакет ТУ: отдельные наборы по этапам в текущей конфигурации не заданы. */
export function employmentDocumentCount(employment: EmploymentData) {
  const documents = packageDocuments(employment);
  return { filled: documents.filter(item => Boolean(item.document?.name?.trim())).length, total: documents.length };
}
export function validatePackage(lead: Lead, e: EmploymentData): string[] {
  const missing: string[] = [];
  const parts = getNameParts(lead.name);
  if (!parts.firstName || !parts.surname) missing.push('ФИО');
  if (!lead.birthDate) missing.push('Дата рождения');
  if (lead.phone.replace(/\D/g, '').length !== 11) missing.push('Телефон (11 цифр)');
  const requiredText: (keyof EmploymentData)[] = ['passportIssuer', 'passportIssueDate', 'passportCode', 'registrationAddress'];
  requiredText.forEach(key => { if (!String(e[key] ?? '').trim()) missing.push(employmentFields.find(f => f.key === key)!.label); });
  for (const [key, digits] of [['passportSeries', 4], ['passportNumber', 6], ['passportCode', 6], ['inn', 12], ['snils', 11]] as const) {
    if (e[key].replace(/\D/g, '').length !== digits && !missing.includes(employmentFields.find(f => f.key === key)!.label)) missing.push(`${employmentFields.find(f => f.key === key)!.label} (${digits} цифр)`);
  }
  packageDocuments(e).forEach(({ label, document }) => { if (!document) missing.push(label); else if (document.remark) missing.push(`${label}: ${document.remark}`); });
  if (e.education.some(item => !item.kind)) missing.push('Вид документа об образовании');
  return missing;
}
export function documentState(lead: Lead, e: EmploymentData): DocumentState {
  const documents = packageDocuments(e);
  if (!documents.some(item => item.document)) return 'Нет документов';
  if (documents.some(item => item.document?.remark)) return 'С замечаниями';
  // Состояние комплекта зависит от документов, а реквизиты проверяются отдельно перед передачей.
  void lead;
  return documents.every(item => item.document) && e.education.every(item => item.kind) ? 'Полный комплект' : 'Неполный комплект';
}
export function synchronizeEmployment(lead: Lead, e: EmploymentData): EmploymentData { return { ...e, documentState: documentState(lead, e) }; }
export function getEmploymentValue(lead: Lead, e: EmploymentData | undefined, key: string): string | number | boolean | string[] {
  if (key === 'comment') return [lead.comment, e?.comment].filter(Boolean).join('\n');
  if (['surname', 'firstName', 'patronymic'].includes(key)) return getNameParts(lead.name)[key as keyof ReturnType<typeof getNameParts>];
  if (key === 'age') { if (!lead.birthDate) return ''; const date = new Date(lead.birthDate), now = new Date(); return now.getFullYear() - date.getFullYear() - Number(now.getMonth() < date.getMonth() || now.getMonth() === date.getMonth() && now.getDate() < date.getDate()); }
  if (key === 'documentState') return e ? documentState(lead, e) : 'Нет документов';
  if (key === 'actualAddress' && e?.addressesMatch) return e.registrationAddress;
  if (key === 'education') return !!e?.education.length;
  if (key.startsWith('contact') && !e?.hasAdditionalContact) return '';
  if ((key === 'additionalDocument' || key === 'additionalDocumentComment') && !e?.additionalDocumentsRequested) return '';
  const field = employmentFields.find(f => f.key === key);
  const value = field?.common ? lead[key as keyof Lead] : e?.[key as keyof EmploymentData] ?? lead[key as keyof Lead];
  if (field?.type === 'file') return !!value;
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.filter((x): x is string => typeof x === 'string');
  return typeof value === 'object' ? '' : value;
}
export function availableActions(e: EmploymentData): EmploymentAction[] {
  if (e.transferStatus === 'Проверка' || e.transferStatus === 'Отправляется') return [];
  if (e.excluded) return ['restore'];
  const byStage: Record<EmploymentStage, EmploymentAction[]> = { 'Не загрузили': [], 'Ожидают модерации': ['send-ss', 'return'], 'Правки в документах': [], 'Правки у рекрутёра': ['send-ss', 'return', 'reject'], 'На проверке СС': ['send-1c', 'return', 'reject'], 'На проверке в 1С': ['approve', 'reject', 'return'], 'Утверждены': [], 'Не утверждены': ['resume'] };
  return [...byStage[e.stage], 'exclude'];
}
export function applyEmploymentAction(lead: Lead, e: EmploymentData, action: EmploymentAction, payload: EmploymentActionPayload = {}): EmploymentData {
  const internal = action.startsWith('transfer-');
  if (!internal && !availableActions(e).includes(action)) throw new Error('Действие недоступно на текущем этапе.');
  let next = { ...e, lastActivity: new Date().toISOString() };
  const reason = (payload.reason ?? '').trim();
  if (action === 'return' || action === 'reject') { if (!reason || reason.length > 512) throw new Error('Укажите причину от 1 до 512 символов.'); next.comment = reason; }
  if (action === 'return') { next.stage = e.stage === 'Ожидают модерации' || e.stage === 'Правки у рекрутёра' ? 'Правки в документах' : 'Правки у рекрутёра'; next.additionalDocumentsRequested = e.additionalDocumentsRequested || !!payload.requestDocuments; }
  if (action === 'send-ss') next.stage = 'На проверке СС';
  if (action === 'approve') next.stage = 'Утверждены';
  if (action === 'reject') next.stage = 'Не утверждены';
  if (action === 'resume') next.stage = 'Ожидают модерации';
  if (action === 'exclude') { const why = payload.exclusionReason ?? payload.reason ?? ''; if (!(exclusionReasons as readonly string[]).includes(why)) throw new Error('Выберите причину исключения.'); if (why === 'Другое' && !payload.comment?.trim()) throw new Error('Для причины «Другое» укажите комментарий.'); next = { ...next, excluded: true, previousStage: e.stage, exclusionReason: why, exclusionType: exclusionType(why), exclusionComment: payload.comment?.trim() ?? '' }; }
  if (action === 'restore') { next.excluded = false; next.stage = e.previousStage ?? e.stage; }
  if (action === 'send-1c') { const missing = validatePackage(lead, e); if (missing.length) throw new Error(`Не хватает или требует исправления: ${missing.join('; ')}`); next.transferStatus = 'Проверка'; next.transferError = ''; }
  if (action === 'transfer-start') { if (e.excluded || e.stage !== 'На проверке СС' || e.transferStatus !== 'Проверка') throw new Error('Отправка не подготовлена.'); const missing = validatePackage(lead, e); if (missing.length) throw new Error(missing.join('; ')); next.transferStatus = 'Отправляется'; next.transferAttempts += 1; }
  if (action === 'transfer-success' || action === 'transfer-error') { if (e.excluded || e.stage !== 'На проверке СС' || e.transferStatus !== 'Отправляется') throw new Error('Нет выполняющейся отправки.'); if (action === 'transfer-success') { next.transferStatus = 'Отправлено'; next.stage = 'На проверке в 1С'; next.transferError = ''; } else { next.transferStatus = 'Ошибка'; next.transferError = payload.error || 'Нет связи с 1С. Повторите отправку.'; } }
  return synchronizeEmployment(lead, next);
}
export function seedEmployment(leads: Lead[]): Record<number, EmploymentData> {
  const sample = leads.filter(l => l.process === 'Массовый подбор' && !l.archived && l.phone.replace(/\D/g, '').length === 11).slice(0, 12);
  const stages: EmploymentStage[] = ['Не загрузили', 'Ожидают модерации', 'Ожидают модерации', 'Ожидают модерации', 'Правки в документах', 'Правки у рекрутёра', 'На проверке СС', 'На проверке в 1С', 'На проверке СС', 'Утверждены', 'Не утверждены', 'Ожидают модерации'];
  return Object.fromEntries(sample.map((lead, i) => {
    const e = makeEmployment(lead); e.stage = stages[i];
    if (i > 0) {
      Object.assign(e, { passportSeries: '45 08', passportNumber: '123456', passportIssuer: 'ГУ МВД России', passportIssueDate: '2016-06-15', passportCode: '770-001', registrationDate: '2016-07-01', registrationAddress: `${lead.city}, ул. Примерная, д. 1`, addressesMatch: true, birthPlace: lead.city, residencePlace: lead.city, inn: '012345678901', snils: '123-456-789 00', dataConfirmed: true, policyAccepted: true, consentAccepted: true });
      for (const key of requiredDocumentFields) e[key] = makeDemoDocument(employmentFields.find(f => f.key === key)!.label);
      e.education = [{ id: `education-${lead.id}`, kind: 'Аттестат', document: makeDemoDocument('Аттестат') }];
    }
    if (i === 1) { e.psychiatristCertificate = undefined; e.narcologistCertificate = undefined; }
    if (i === 2 || i === 4) { e.passportPhoto = { ...e.passportPhoto!, remark: 'Фото нечёткое, замените документ' }; e.comment = 'Нужна чёткая копия паспорта.'; }
    if (i === 3) e.comment = 'Кандидат исправил документы. Комплект готов к повторной модерации.';
    if (i === 5) { e.comment = 'Проверьте адрес регистрации по паспорту.'; e.additionalDocumentsRequested = true; }
    if (i === 7 || i === 9) { e.transferStatus = 'Отправлено'; e.transferAttempts = 1; }
    if (i === 8) { e.transferStatus = 'Ошибка'; e.transferError = 'Нет связи с 1С.'; e.demoFailOnce = true; }
    if (i === 10) e.comment = 'Документы не прошли согласование.';
    if (i === 11) Object.assign(e, { excluded: true, previousStage: e.stage, exclusionReason: 'Инактив 3 дня', exclusionType: 'Отказ' });
    return [lead.id, synchronizeEmployment(lead, e)];
  }));
}

export const employmentProfileGroups = [
  { name: 'Адреса и регистрация', keys: ['registrationAddress', 'addressesMatch', 'actualAddress', 'registrationDate', 'birthPlace', 'residencePlace'] },
  { name: 'Паспорт', keys: ['passportSeries', 'passportNumber', 'passportIssuer', 'passportIssueDate', 'passportCode', 'passportPhoto', 'passportRegistration'] },
  { name: 'Документы', keys: ['snils', 'inn', 'snilsScan', 'innScan'] },
  { name: 'Образование', keys: ['education'] },
  { name: 'Трудоустройство', keys: ['housingRequired', 'employmentRecord'] },
  { name: 'Справки', keys: ['criminalCertificate', 'narcologistCertificate', 'psychiatristCertificate'] },
  { name: 'Дополнительный контакт', keys: ['hasAdditionalContact', 'contactRelation', 'contactSurname', 'contactFirstName', 'contactPatronymic', 'contactPhone'] },
  { name: 'Соглашения', keys: ['consentScan', 'dataConfirmed', 'policyAccepted', 'consentAccepted'] },
  { name: 'Дополнительные документы', keys: ['additionalDocument', 'additionalDocumentComment'] },
];
