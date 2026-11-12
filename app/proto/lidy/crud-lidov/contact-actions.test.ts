import test from 'node:test';
import assert from 'node:assert/strict';
import { contactAction } from '../../../../lib/hrm/contact-actions.ts';

test('контакты: телефон, почта, Telegram и MAX открывают соответствующий канал', () => {
  assert.equal(contactAction('phone', '8 (916) 123-45-67').href, 'tel:+79161234567');
  assert.equal(contactAction('phone', '+49 151 12345678').href, 'tel:+4915112345678');
  assert.equal(contactAction('email', 'a@example.ru').href, 'mailto:a%40example.ru');
  assert.equal(contactAction('telegram', 'https://t.me/Candidate17').href, 'https://t.me/candidate17');
  assert.equal(contactAction('telegram', '+7 916 123-45-67').href, 'https://t.me/+79161234567');
  assert.equal(contactAction('max', 'max.ru/u/profile-id').href, 'https://max.ru/u/profile-id');
  assert.ok(contactAction('max', '+7 916 123-45-67').hint);
});

test('контакты: некорректные значения не становятся ссылками для звонка или перехода', () => {
  assert.equal(contactAction('phone', 'abc123456789').href, null);
  assert.equal(contactAction('email', 'name\r\n@example.ru').href, null);
  assert.equal(contactAction('telegram', 'javascript:alert(1)').href, null);
  assert.equal(contactAction('max', 'https://max.ru.attacker.test/u/profile').href, 'https://web.max.ru/');
  assert.equal(contactAction('max', 'https://user:pass@max.ru/u/profile').href, 'https://web.max.ru/');
});
