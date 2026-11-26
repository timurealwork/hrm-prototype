const headings = {
  'должность': 'position',
  'количество': 'headcount',
  'заработная плата': 'salary',
  'территория': 'location',
  'необходимость командировок': 'travel',
  'требования к знаниям кандидата': 'requirements',
  'требования к кандидату': 'requirements',
  'образование': 'education',
  'опыт и навыки': 'skills',
  'опыт работы': 'skills',
  'обязанности': 'duties',
  'дополнительные требования': 'additionalRequirements',
  'телефонное интервью': 'interviewQuestions',
  'интервью': 'interviewFormat',
  'условия': 'conditions',
  'график работы': 'schedule',
} as const;
export const docxFields = [...new Set(Object.values(headings))];
type Field = (typeof headings)[keyof typeof headings];

async function documentXml(file: File) {
  const buffer = await file.arrayBuffer();
  const zip = new DataView(buffer);
  const decoder = new TextDecoder();
  for (let end = zip.byteLength - 22; end >= Math.max(0, zip.byteLength - 65557); end--) {
    if (zip.getUint32(end, true) !== 0x06054b50 || end + 22 + zip.getUint16(end + 20, true) !== zip.byteLength) continue;
    let entry = zip.getUint32(end + 16, true);
    const count = zip.getUint16(end + 10, true);
    for (let i = 0; i < count; i++) {
      if (zip.getUint32(entry, true) !== 0x02014b50) break;
      const nameLength = zip.getUint16(entry + 28, true);
      const name = decoder.decode(new Uint8Array(buffer, entry + 46, nameLength));
      if (name === 'word/document.xml') {
        const offset = zip.getUint32(entry + 42, true);
        if (zip.getUint32(offset, true) !== 0x04034b50 || zip.getUint32(entry + 24, true) > 8_000_000) break;
        const start = offset + 30 + zip.getUint16(offset + 26, true) + zip.getUint16(offset + 28, true);
        const compressed = new Uint8Array(buffer, start, zip.getUint32(entry + 20, true));
        const method = zip.getUint16(entry + 10, true);
        if (method === 0) return decoder.decode(compressed);
        if (method !== 8) break;
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).text();
      }
      entry += 46 + nameLength + zip.getUint16(entry + 30, true) + zip.getUint16(entry + 32, true);
    }
    break;
  }
  throw new Error('Не удалось прочитать содержимое DOCX.');
}

export async function readDocxParagraphs(file: File) {
  if (!/\.docx$/i.test(file.name) || file.size > 15_000_000) throw new Error('Выберите файл DOCX размером до 15 МБ.');
  const xml = new DOMParser().parseFromString(await documentXml(file), 'application/xml');
  return Array.from(xml.getElementsByTagNameNS('*', 'p'), paragraph =>
    Array.from(paragraph.getElementsByTagNameNS('*', 't'), text => text.textContent ?? '').join('').trim()
  ).filter(Boolean);
}

export async function parseRequestDocx(file: File) {
  const paragraphs = await readDocxParagraphs(file);
  const fields: Partial<Record<Field, string>> = {};
  let current: Field | undefined;
  let positions = 0;
  for (const paragraph of paragraphs) {
    const [label, ...inlineParts] = paragraph.split(':');
    const key = label.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ru');
    if (key === 'согласовано') break;
    if (Object.hasOwn(headings, key)) {
      current = headings[key as keyof typeof headings];
      if (current === 'position' && ++positions > 1) {
        throw new Error('В файле несколько должностей. Загрузите ТЗ на одну должность.');
      }
    }
    const value = Object.hasOwn(headings, key) ? inlineParts.join(':').trim() : paragraph;
    if (current && value) fields[current] = [fields[current], value].filter(Boolean).join('\n');
  }
  if (!fields.position || !Object.keys(fields).some(key => key !== 'position' && key !== 'headcount')) {
    throw new Error('Не удалось распознать поля ТЗ. Проверьте заголовки разделов в файле.');
  }
  return { ...fields, position: fields.position };
}
