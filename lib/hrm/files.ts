import type { FieldDefinition, StoredFile } from './model.ts';

export const DEFAULT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.doc,.docx,.txt';
export function validateUpload(file: Pick<File, 'name' | 'size' | 'type'>, def: FieldDefinition): string {
  if (file.size > (def.settings?.maxSize ?? 10 * 1024 * 1024)) return 'Файл превышает допустимый размер.';
  const accept = (def.settings?.accept || DEFAULT_ACCEPT).split(',').map(item => item.trim().toLowerCase()).filter(Boolean);
  if (!accept.some(item => item.startsWith('.') ? file.name.toLowerCase().endsWith(item) : item.endsWith('/*') ? file.type.startsWith(item.slice(0, -1)) : file.type === item)) return 'Тип файла не поддерживается.';
  return '';
}
function openFiles(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('hrm-files', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Не удалось открыть хранилище файлов.'));
  });
}
export async function saveFile(file: File, def: FieldDefinition): Promise<StoredFile> {
  const error = validateUpload(file, def); if (error) throw new Error(error);
  const db = await openFiles(); const id = crypto.randomUUID();
  try { await new Promise<void>((resolve, reject) => { const transaction = db.transaction('files', 'readwrite'); transaction.objectStore('files').put(file, id); transaction.oncomplete = () => resolve(); transaction.onerror = transaction.onabort = () => reject(new Error('Не удалось сохранить файл. Проверьте свободное место.')); }); }
  finally { db.close(); }
  return { id, name: file.name, size: file.size, mime: file.type };
}
export async function readFile(id: string): Promise<Blob> {
  const db = await openFiles();
  try { return await new Promise((resolve, reject) => { const request = db.transaction('files').objectStore('files').get(id); request.onsuccess = () => request.result instanceof Blob ? resolve(request.result) : reject(new Error('Содержимое файла отсутствует в этом браузере.')); request.onerror = () => reject(new Error('Не удалось прочитать файл.')); }); }
  finally { db.close(); }
}
export async function removeFile(id: string): Promise<void> {
  const db = await openFiles();
  try { await new Promise<void>((resolve, reject) => { const transaction = db.transaction('files', 'readwrite'); transaction.objectStore('files').delete(id); transaction.oncomplete = () => resolve(); transaction.onerror = transaction.onabort = () => reject(new Error('Не удалось удалить файл.')); }); }
  finally { db.close(); }
}
