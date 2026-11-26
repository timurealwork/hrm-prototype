'use client';
import { showNotification } from '@/components/hrm/show-notification';
import { undoableTransaction, type UndoAction } from './undo-action';
import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Button, CheckBox, Color, Input, InputPhone, Modal, Size, Text, TextColor, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { parseResume, resumeAccept } from '@/lib/requests/parse-resume';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { emptyDraft } from '@/lib/hrm/drafts';
import { normalizeEmail, normalizePhone, normalizeTelegram } from '@/lib/hrm/contacts';
import { findMatches } from '@/lib/hrm/matches';
import { activeLead, valueOf } from '@/lib/hrm/selectors';
import { addCandidateToFunnel, applyCandidateDraft, createCandidateLead, draftKeys, draftValidationIssue, unsafeLeadReason } from '@/lib/hrm/transfer';
import { idForKey } from '@/lib/hrm/field-registry';
import type { Draft } from '@/lib/hrm/model';
import { sources } from '@/app/proto/lidy/crud-lidov/data';
import { Choice } from './kit-field';

const fieldLabels: Record<keyof Draft, string> = { name: 'ФИО', phone: 'Телефон', telegram: 'Telegram', email: 'Email', city: 'Город', source: 'Источник' };
type NameParts = { lastName: string; firstName: string; middleName: string };
type CreationDraft = Draft & { nameParts?: NameParts };
const hasContact = (draft: Draft) => [draft.phone, draft.telegram, draft.email].some(value => value.trim());

function equivalent(key: keyof Draft, a: string, b: string) {
  if (key === 'phone') return normalizePhone(a) === normalizePhone(b);
  if (key === 'telegram') return normalizeTelegram(a) === normalizeTelegram(b);
  if (key === 'email') return (normalizeEmail(a) ?? a.trim()) === (normalizeEmail(b) ?? b.trim());
  return a.trim() === b.trim();
}

export function CreateLead({ funnelId, onClose, onCreated, onOpen }: { funnelId: string; onClose: () => void; onCreated: (id: number, undo?: UndoAction) => void; onOpen: (id: number) => void }) {
  const { state, transact, getState } = useHrm();
  const draft: CreationDraft = { ...(state.drafts[funnelId] ?? emptyDraft()), city: '' };
  const [nameParts, setNameParts] = useState(() => {
    if (draft.nameParts) return draft.nameParts;
    const [lastName = '', firstName = '', ...middleName] = draft.name.trim().split(/\s+/);
    return { lastName, firstName, middleName: middleName.join(' ') };
  });
  const matches = findMatches(state, draft);
  const [selected, setSelected] = useState<number | null>(null);
  const [carry, setCarry] = useState<string[]>([]);
  const [discard, setDiscard] = useState(false);
  const [separate, setSeparate] = useState(false);
  const [contactsChecked, setContactsChecked] = useState(false);
  const draftWriteError = useRef('');
  const resumeInput = useRef<HTMLInputElement>(null);
  const resumeRead = useRef(0);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeFile, setResumeFile] = useState('');
  const [resumeError, setResumeError] = useState('');
  const contactsMissing = contactsChecked && !hasContact(draft);
  const contactHint = 'Укажите телефон, Telegram или email.';
  const issue = contactsChecked && !contactsMissing ? draftValidationIssue(draft) : null;
  function hintFor(field: 'name' | 'phone' | 'telegram' | 'email') {
    if (field !== 'name' && contactsMissing) return contactHint;
    return issue?.field === field ? issue.message : undefined;
  }
  const candidate = selected === null ? undefined : state.candidates[selected];
  const current = selected === null ? undefined : activeLead(state, selected);
  const different = current && current.funnelId !== funnelId;
  const unsafe = current && unsafeLeadReason(state, current);
  const differences = candidate ? draftKeys.filter(key => draft[key].trim() && !equivalent(key, draft[key], String(valueOf(candidate, key) ?? ''))) : [];
  function update(key: keyof Draft, value: string, parts?: NameParts) {
    try {
      transact(s => {
        const next: CreationDraft = { ...(s.drafts[funnelId] ?? emptyDraft()), [key]: value, ...(parts ? { nameParts: parts } : {}) };
        s.drafts[funnelId] = next;
      });
      draftWriteError.current = '';
      if (key === 'phone' || key === 'telegram' || key === 'email') { setSeparate(false); setSelected(null); setCarry([]); setDiscard(false); }
    } catch (cause) {
      const message = (cause as Error).message;
      if (draftWriteError.current !== message) {
        draftWriteError.current = message;
        showNotification(message, 'error');
      }
    }
  }
  async function importResume(file: File) {
    const read = ++resumeRead.current;
    setResumeLoading(true);
    setResumeError('');
    setResumeFile('');
    try {
      const resume = await parseResume(file);
      if (read !== resumeRead.current) return;
      const phone = normalizePhone(resume.phone);
      const found = [resume.name, phone, resume.telegram, resume.email].filter(Boolean);
      if (!found.length) throw new Error('В резюме не нашлись ФИО и контакты. Заполните поля вручную.');
      if (resume.name) {
        const [lastName = '', firstName = '', ...middleName] = resume.name.trim().split(/\s+/);
        const parts = { lastName, firstName, middleName: middleName.join(' ') };
        setNameParts(parts);
        update('name', resume.name.trim(), parts);
      }
      if (phone) update('phone', '+' + phone);
      if (resume.telegram) update('telegram', resume.telegram);
      if (resume.email) update('email', resume.email);
      setResumeFile(file.name);
    } catch (cause) {
      if (read === resumeRead.current) setResumeError(cause instanceof Error ? cause.message : 'Не удалось прочитать резюме.');
    } finally {
      if (read === resumeRead.current) setResumeLoading(false);
    }
  }
  function submit() {
    try {
      const latest = { ...(getState().drafts[funnelId] ?? emptyDraft()), city: '' };
      if (selected !== null) {
        if (differences.length && !carry.length && !discard) throw new Error('Выберите данные для переноса или оставьте существующие.');
        if (carry.includes('email') && !normalizeEmail(latest.email)) throw new Error('Проверьте email.');
        let id = 0;
        transact(s => {
          const existing = s.candidates[selected];
          if (!existing) throw new Error('Кандидат больше недоступен.');
          applyCandidateDraft(s, existing, latest, carry);
          id = addCandidateToFunnel(s, selected, funnelId, different ? { confirmed: true, expectedSourceLeadId: current.id, expectedSourceStageId: current.stageId } : false);
          delete s.drafts[funnelId];
        });
        onClose(); onOpen(id); return;
      }
      setContactsChecked(true);
      if (!hasContact(latest) || draftValidationIssue(latest)) return;
      let id = 0;
      const undo = undoableTransaction(getState, transact, s => { id = createCandidateLead(s, funnelId, latest, separate).leadId; });
      onCreated(id, undo);
    } catch (cause) { showNotification((cause as Error).message, 'error'); }
  }
  const title = candidate ? different ? 'Передать кандидата' : 'Использовать существующего кандидата' : 'Новый лид';
  return <Modal open size={Size.Sm} {...{ ariaLabel: title }} title={<Text variant="h4" weight="bold">{title}</Text>}
    subtitle={state.funnels.find(f => f.id === funnelId)?.title} onOpenChange={open => { if (!open) onClose(); }}
    bottomSlot={<div className="lab-create-actions"><Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button><Button size={Size.Sm} htmlType="submit" form="lab-create-lead" disabled={!!unsafe || (!candidate && matches.length > 0 && !separate)}>{candidate ? different ? 'Подтвердить передачу' : current ? 'Открыть существующего лида' : 'Добавить в воронку' : 'Создать лида'}</Button></div>}>
    <form id="lab-create-lead" className="lab-stack" onSubmit={e => { e.preventDefault(); submit(); }}>
      {candidate ? <>
        <Text>{String(valueOf(candidate, 'name'))} · ID {candidate.id}</Text>
        {different && <Text>{`Из «${state.funnels.find(f => f.id === current.funnelId)?.title}» в «${state.funnels.find(f => f.id === funnelId)?.title}». Предыдущее участие завершится; данные и история сохранятся. Процессные поля не переносятся.`}</Text>}
        {unsafe && <Text color={TextColor.Danger}>{unsafe}</Text>}
        {differences.length > 0 && <Text>Выберите данные из формы для переноса в карточку кандидата:</Text>}
        {differences.map(key => {
          const locked = !!candidate.values[idForKey(key)]?.confirmed;
          return <CheckBox key={key} disabled={locked || discard} label={`${fieldLabels[key]}: ${String(valueOf(candidate, key) ?? '—')} → ${draft[key]}${locked ? ' (подтверждено)' : ''}`} checked={carry.includes(key)} onChange={e => setCarry(e.target.checked ? [...carry, key] : carry.filter(k => k !== key))} />;
        })}
        {!!differences.length && <CheckBox label="Оставить существующие данные" checked={discard} onChange={e => { setDiscard(e.target.checked); setCarry([]); }} />}
        <Button type={Type.Flat} onClick={() => { setSelected(null); setCarry([]); setDiscard(false); }}>Назад к форме</Button>
      </> : <>
        <div className="lab-stack">
          <input ref={resumeInput} type="file" accept={resumeAccept} hidden onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importResume(file);
          }} />
          <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} iconLeft={FileUp} loading={resumeLoading} onClick={() => resumeInput.current?.click()}>Загрузить резюме</Button>
          {resumeFile && !resumeLoading && <Text color={TextColor.Inverse}>{`Данные из «${resumeFile}» подставлены в форму. Проверьте их перед созданием.`}</Text>}
          {resumeError && <Text color={TextColor.Danger} role="alert">{resumeError}</Text>}
          {([['lastName', 'Фамилия'], ['firstName', 'Имя'], ['middleName', 'Отчество']] as const).map(([key, label]) => <Input key={key} label={label} autoFocus={key === 'lastName'} value={nameParts[key]} maxLength={100}
            error={key === 'firstName' && !!hintFor('name')} hintError={key === 'firstName' ? hintFor('name') : undefined} onChange={e => {
            const next = { ...nameParts, [key]: e.target.value };
            setNameParts(next);
            update('name', [next.lastName, next.firstName, next.middleName].map(value => value.trim()).filter(Boolean).join(' '), next);
          }} />)}
          <InputPhone label={fieldLabels.phone} value={draft.phone} defaultCountry="RU" error={!!hintFor('phone')} hintError={hintFor('phone')} onValueChange={value => update('phone', value)} />
          <Input label={fieldLabels.telegram} value={draft.telegram} maxLength={254} error={!!hintFor('telegram')} hintError={hintFor('telegram')} onChange={e => update('telegram', e.target.value)} />
          <Input type="email" autoComplete="email" label={fieldLabels.email} value={draft.email} maxLength={254} error={!!hintFor('email')}
            hintError={hintFor('email')} onChange={event => update('email', event.target.value)} />
          <Choice label={fieldLabels.source} value={draft.source} options={[{ value: '', label: 'Не указан' }, ...sources.map(value => ({ value, label: value }))]} onChange={value => update('source', value)} />
        </div>
        {matches.length > 0 && <>
          <Text>Найдены совпадения: {matches.length}. Используйте существующего кандидата или подтвердите создание отдельного.</Text>
          {matches.map(match => <Button key={match.candidate.id} type={Type.Flat} onClick={() => { setSelected(match.candidate.id); setSeparate(false); }}>{String(valueOf(match.candidate, 'name'))} · {match.reasons.join(', ')}</Button>)}
          <CheckBox label="Создать отдельного кандидата, несмотря на совпадения" checked={separate} onChange={e => setSeparate(e.target.checked)} />
        </>}
      </>}
    </form>
  </Modal>;
}
