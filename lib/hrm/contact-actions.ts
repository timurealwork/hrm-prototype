import { normalizePhone, normalizeTelegram } from './contacts.ts';

export type ContactKind = 'phone' | 'email' | 'telegram' | 'max';

export function contactAction(kind: ContactKind, input: string): { href: string | null; label: string; hint?: string } {
  const value = input.trim();
  const phone = /^\+?[\d\s().-]+$/.test(value) ? normalizePhone(value) ?? value.replace(/\D/g, '') : '';
  const validPhone = /^\d{7,15}$/.test(phone);
  if (kind === 'phone') return { href: validPhone ? `tel:+${phone}` : null, label: 'Позвонить' };
  if (kind === 'email') return { href: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? `mailto:${encodeURIComponent(value)}` : null, label: 'Написать письмо' };
  if (kind === 'telegram') {
    const handle = normalizeTelegram(value);
    return { href: handle ? `https://t.me/${handle}` : validPhone ? `https://t.me/+${phone}` : null, label: 'Написать в Telegram' };
  }
  try {
    const url = new URL(/^max\.ru\//i.test(value) ? `https://${value}` : value);
    if (url.protocol === 'https:' && ['max.ru', 'www.max.ru'].includes(url.hostname) && !url.username && !url.password) {
      return { href: url.href, label: 'Написать в MAX' };
    }
  } catch { /* A MAX contact may contain a phone number instead of a profile link. */ }
  return { href: 'https://web.max.ru/', label: 'Открыть MAX', hint: 'Скопируйте контакт и найдите его в MAX.' };
}
