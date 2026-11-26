import { readDocxParagraphs } from './parse-request-docx';
import { readResumePdf } from './read-resume-pdf';

export const resumeAccept = '.pdf,.docx,.txt';

export type ParsedResume = {
  name: string;
  role: string;
  city: string;
  email: string;
  phone: string;
  telegram: string;
  history: string;
};

export async function parseResume(file: File): Promise<ParsedResume> {
  if (!/\.(pdf|docx|txt)$/i.test(file.name) || file.size > 2_000_000) throw new Error('Выберите PDF, DOCX или TXT размером до 2 МБ.');
  const lines = /\.pdf$/i.test(file.name) ? await readResumePdf(file) : /\.docx$/i.test(file.name) ? await readDocxParagraphs(file) :
    (await file.text()).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const history = lines.join('\n');
  if (!history.trim()) throw new Error('В файле нет текста.');
  const field = (pattern: RegExp) => lines.map(line => line.match(pattern)?.[1]?.trim()).find(Boolean) ?? '';
  const name = field(/^(?:фио|ф\.и\.о\.|имя|фамилия и имя)\s*:\s*(.+)$/i);
  const firstLine = lines.find(line => !/^(резюме|curriculum vitae|cv)$/i.test(line));
  const looksLikeName = firstLine && /^[А-ЯЁA-Z][а-яёa-z-]+(?:\s+[А-ЯЁA-Z][а-яёa-z-]+){1,2}$/.test(firstLine);
  const telegram = history.match(/(?:t\.me\/|telegram\s*:\s*@?|tg\s*:\s*@?)([a-z][a-z0-9_]{4,31})/i)?.[1]
    ?? history.match(/(?:^|\s)@([a-z][a-z0-9_]{4,31})\b(?!\.)/i)?.[1] ?? '';
  return {
    name: name || (looksLikeName ? firstLine : ''),
    role: field(/^(?:должность|желаемая должность|позиция|специализация)\s*:\s*(.+)$/i),
    city: field(/^(?:город|место проживания|населённый пункт)\s*:\s*(.+)$/i),
    email: history.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] ?? '',
    phone: history.match(/(?:\+7|8)[ ()-]*\d{3}[ ()-]*\d{3}[ -]*\d{2}[ -]*\d{2}/)?.[0] ?? '',
    telegram: telegram ? '@' + telegram : '',
    history,
  };
}
