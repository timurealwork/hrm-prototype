'use client';

import { useState } from 'react';
import { Card, Chips, Color, IconButton, Input, InputPhone, Popover, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check, Copy, Mail, MessageCircle, MessagesSquare, Phone, X } from 'lucide-react';
import type { Lead } from '@/app/proto/lidy/crud-lidov/data';
import { contactAction, type ContactKind } from '@/lib/hrm/contact-actions';
import { contactReadOnlyReason, saveLeadContact } from '@/lib/hrm/lead-contacts';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';

const contactTypes = [
  { kind: 'phone', label: 'Телефон', icon: Phone },
  { kind: 'email', label: 'Почта', icon: Mail },
  { kind: 'telegram', label: 'Telegram', icon: MessageCircle },
  { kind: 'max', label: 'MAX', icon: MessagesSquare },
] as const;

function ContactPopover({ lead, contact, open, onOpenChange }: {
  lead: Lead; contact: typeof contactTypes[number]; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  const { state, transact } = useHrm();
  const { kind, label, icon } = contact;
  const value = lead[kind]?.trim() ?? '';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [baseline, setBaseline] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const reason = contactReadOnlyReason(state, lead.id, kind);
  const action = value ? contactAction(kind, value) : null;
  function edit() {
    setDraft(lead[kind] ?? ''); setBaseline(lead[kind] ?? ''); setEditing(!editing); setError('');
  }
  function save() {
    try {
      transact(next => saveLeadContact(next, lead.id, kind, draft, baseline));
      setBaseline(draft.trim()); setDraft(draft.trim()); setEditing(!draft.trim()); setError(''); setCopied(false);
    } catch (cause) { setError((cause as Error).message); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(value); setCopied(true); setError(''); }
    catch { setCopied(false); setError('Не удалось скопировать. Попробуйте ещё раз.'); }
  }
  function connect() {
    if (!action?.href) return;
    if (kind === 'telegram' || kind === 'max') window.open(action.href, '_blank', 'noopener,noreferrer');
    else window.location.assign(action.href);
  }
  return <Popover open={open} onOpenChange={next => {
    onOpenChange(next); setEditing(next && !value && !reason); setDraft(lead[kind] ?? '');
    setBaseline(lead[kind] ?? ''); setError(''); setCopied(false);
  }}>
    <Popover.Trigger><IconButton icon={icon} size={Size.Sm} type="ghost" color={value ? Color.Info : Color.Inverse}
      className={value ? undefined : 'lab-lead-contact-trigger-empty'}
      aria-label={`${label}: ${lead.name}`} title={value ? label : `${label}: не заполнено`} /></Popover.Trigger>
    <Popover.Content align="end" aria-label={`${label} — контакт`}>
        <Card size={Size.Xs} className="lab-lead-contact-details shadow-popover">
          <Text variant={TextVariant.B2} weight={TextWeight.Medium} color={TextColor.Basic} shade={TextShade.Primary}>{label}</Text>
          {value && <div className="lab-lead-contact-buttons">
            <Chips size={Size.Sm} type={Type.Fill} scaling={false}
              className="lab-lead-contact-chip" disabled={!!reason} title={reason ?? (value || `Добавить: ${label}`)}
              aria-label={`${value ? 'Редактировать' : 'Добавить'}: ${label}`} onClick={edit}>
              <span className="lab-lead-contact-chip-value">{value || 'Добавить'}</span>
            </Chips>
            <Chips size={Size.Sm} type={Type.Fill} iconOnly={copied ? Check : Copy} scaling={false} disabled={!value}
              aria-label={copied ? 'Скопировано' : 'Скопировать'} title={copied ? 'Скопировано' : 'Скопировать'} onClick={() => void copy()} />
            <Chips size={Size.Sm} type={Type.Fill} iconOnly={icon} scaling={false} disabled={!action?.href}
              aria-label={action?.label ?? 'Связаться'} title={action?.label ?? 'Связаться'} onClick={connect} />
          </div>}
          {editing && <form className="lab-lead-contact-editor" onSubmit={event => { event.preventDefault(); save(); }}>
            <div className="lab-lead-contact-editor-input">
            {kind === 'phone'
              ? <InputPhone autoFocus size={Size.Xs} aria-label={`Изменить: ${label}`} value={draft} onValueChange={setDraft} clearable={false} />
              : <Input autoFocus size={Size.Xs} aria-label={`Изменить: ${label}`} value={draft}
                  placeholder={kind === 'email' ? 'name@example.ru' : kind === 'telegram' ? '@username или номер' : 'Ссылка или номер'}
                  onChange={event => setDraft(event.target.value)} clearable={false} />}
            </div>
            <div className="lab-lead-contact-editor-actions">
              <Chips iconOnly={Check} type={Type.Fill} size={Size.Sm} scaling={false} aria-label="Сохранить контакт" title="Сохранить" disabled={!!reason || draft.trim() === baseline.trim()} onClick={save} />
              <Chips iconOnly={X} type={Type.Fill} size={Size.Sm} scaling={false} aria-label="Сбросить изменения" title="Сбросить" onClick={() => {
                setDraft(baseline); setEditing(false); setError(''); if (!value) onOpenChange(false);
              }} />
            </div>
          </form>}
          <span role="status" className="sr-only">{copied ? 'Контакт скопирован' : ''}</span>
          {action?.hint && !editing && <Text variant={TextVariant.B3} shade={TextShade.Complementary}>{action.hint}</Text>}
          {error && <Text role="alert" variant={TextVariant.B3} color={TextColor.Danger}>{error}</Text>}
        </Card>
    </Popover.Content>
  </Popover>;
}

export function LeadContactActions({ lead }: { lead: Lead }) {
  const [open, setOpen] = useState<ContactKind | null>(null);
  return <div className="lab-lead-contact-actions" role="group" aria-label={`Контакты: ${lead.name}`}
    onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    {contactTypes.map(contact => <ContactPopover key={contact.kind} lead={lead} contact={contact}
      open={open === contact.kind} onOpenChange={next => setOpen(next ? contact.kind : null)} />)}
  </div>;
}
