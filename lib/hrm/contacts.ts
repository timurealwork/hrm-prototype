export function normalizePhone(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return '7' + digits;
  return digits.length === 11 && /^[78]/.test(digits) ? '7' + digits.slice(1) : null;
}
export function normalizeTelegram(value: string): string | null {
  const handle = value.trim().replace(/^https?:\/\/(?:www\.)?t\.me\//i, '').replace(/^@/, '').replace(/\/$/, '').toLowerCase();
  return /^[a-z][a-z0-9_]{4,31}$/.test(handle) ? handle : null;
}
export function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}
export function contactFingerprint(phone: string, telegram: string) { return [normalizePhone(phone) ?? '', normalizeTelegram(telegram) ?? ''].join('|'); }
