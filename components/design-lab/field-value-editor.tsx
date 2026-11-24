'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Color, DatePicker, FieldHint, FieldWrapper, Input, InputFiles, InputNumber, InputPhone, MultiSelect, Select, Size, Text, TextArea, Type } from '@games-alabuga/ui-kit-dev-redesign';
import type { FieldDefinition, HrmState, MoneyValue, StoredFile } from '@/lib/hrm/model';
import type { Education } from '@/app/proto/lidy/crud-lidov/employment';
import { fieldOptions, formatFieldValue, present } from '@/lib/hrm/custom-fields';
import { DEFAULT_ACCEPT, readFile, saveFile, validateUpload } from '@/lib/hrm/files';
import { owners } from '@/app/proto/lidy/crud-lidov/data';
import { HRM_USER } from '@/components/hrm/hrm-user';
import { showNotification } from '@/components/hrm/show-notification';
import { OptionsSelect } from './filter-select';
import { visibleOptionLimit } from './option-popover-list';

export function employeeOptions(state?: HrmState) {
  return [...new Set([HRM_USER.fullName, ...owners, ...Object.values(state?.leads ?? {}).map(lead => lead.owner)].filter(Boolean))].map(value => ({ value, label: value }));
}
function calendarDay(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function moscowParts(value: string, withSeconds: boolean) {
  if (!value || !Number.isFinite(Date.parse(value))) return ['', ''];
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value)).map(item => [item.type, item.value]));
  return [`${parts.year}-${parts.month}-${parts.day}`, withSeconds ? `${parts.hour}:${parts.minute}:${parts.second}` : `${parts.hour}:${parts.minute}`];
}
function maskTime(raw: string, withSeconds: boolean) {
  return (raw.replace(/\D/g, '').slice(0, withSeconds ? 6 : 4).match(/.{1,2}/g) ?? []).join(':');
}
function validTime(value: string, withSeconds: boolean) {
  return (withSeconds ? /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/ : /^([01]\d|2[0-3]):[0-5]\d$/).test(value);
}
function TimeField({ label, value, onChange, disabled, size, error, withSeconds = false }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; size?: Size; error?: boolean; withSeconds?: boolean }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  return <Input size={size} label={label} disabled={disabled} error={error} placeholder={withSeconds ? 'ЧЧ:ММ:СС' : 'ЧЧ:ММ'} inputMode="numeric" value={text} onChange={event => {
    const shown = maskTime(event.target.value, withSeconds);
    setText(shown);
    if (validTime(shown, withSeconds)) onChange(shown);
    else if (!shown) onChange('');
  }} onBlur={() => { if (!validTime(text, withSeconds)) setText(value); }} />;
}
export function DateTimeField({ label, value, onChange, disabled, size, error, withSeconds = false }: { label: string; value?: string; onChange: (value: string) => void; disabled?: boolean; size?: Size; error?: boolean; withSeconds?: boolean }) {
  const [day, time] = moscowParts(value ?? '', withSeconds);
  const [partial, setPartial] = useState({ day, time });
  function change(date: string, clock: string) {
    setPartial({ day: date, time: clock });
    onChange(date && clock ? new Date(`${date}T${clock}${withSeconds ? '' : ':00'}+03:00`).toISOString() : '');
  }
  return <div className="lab-datetime-row"><DatePicker size={size} label={label} value={day || partial.day} format="yyyy-MM-dd" disabled={disabled} error={error} onChangeDate={date => change(date ? calendarDay(date) : '', time || partial.time)} onClear={() => change('', '')} /><TimeField size={size} label={withSeconds ? 'Время (ЧЧ:ММ:СС)' : 'Время'} withSeconds={withSeconds} value={time || partial.time} disabled={disabled} error={error} onChange={next => change(day || partial.day, next)} /></div>;
}

function maskedNumber(raw: string, mask: string) {
  const prefix = mask.split('X', 1)[0];
  const prefixDigits = prefix.replace(/\D/g, '');
  const rawDigits = raw.replace(/\D/g, '');
  const placeholders = mask.match(/X/g)?.length ?? 0;
  const includesPrefix = raw.startsWith(prefix) || rawDigits.length > placeholders && rawDigits.startsWith(prefixDigits);
  const digits = includesPrefix ? rawDigits.slice(prefixDigits.length) : rawDigits;
  if (!digits.length) return '';
  let index = 0;
  let result = prefix;
  for (const character of mask.slice(prefix.length)) {
    if (index === digits.length) break;
    result += character === 'X' ? digits[index++] : character;
  }
  return result;
}
function inlineMarkdown(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((piece, index) => {
    if (piece.startsWith('**')) return <strong key={index}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith('*')) return <em key={index}>{piece.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(piece);
    return link ? <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a> : piece;
  });
}
export function MarkdownPreview({ value }: { value: string }) {
  const blocks: ReactNode[] = []; const lines = value.split('\n');
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]; const bullet = /^\s*[-*] /.test(line); const ordered = /^\s*\d+\. /.test(line);
    if (bullet || ordered) {
      const items: ReactNode[] = []; const pattern = bullet ? /^\s*[-*] / : /^\s*\d+\. /;
      while (index < lines.length && pattern.test(lines[index])) { items.push(<li key={index}>{inlineMarkdown(lines[index].replace(pattern, ''))}</li>); index++; }
      index--; blocks.push(bullet ? <ul key={index}>{items}</ul> : <ol key={index}>{items}</ol>);
    } else if (line.trim()) blocks.push(<Text as="p" key={index}>{inlineMarkdown(line)}</Text>);
  }
  return <div className="lab-markdown" aria-label="Предпросмотр форматированного текста">{blocks.length ? blocks : <Text>Не заполнено</Text>}</div>;
}
export function FieldValueEditor({ definition: def, value, onChange, disabled = false, error, state, label, size = Size.Md, externalLabel = false }: { definition: FieldDefinition; value: unknown; onChange: (value: unknown) => void; disabled?: boolean; error?: string; state?: HrmState; label?: string; size?: Size; externalLabel?: boolean }) {
  const [uploadError, setUploadError] = useState(''); const [busy, setBusy] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const caption = label ?? def.label;
  const props = { size, label: externalLabel ? undefined : caption, disabled, error: !!error, hintError: externalLabel ? undefined : error || undefined, hint: externalLabel ? undefined : def.hint, required: def.required };
  const frame = (node: ReactNode) => externalLabel ? <FieldWrapper className="bp-editor-field" size={size} label={caption} hint={error ? undefined : def.hint} hintError={error || undefined} error={!!error}>{node}</FieldWrapper> : node;
  const string = String(value ?? '');
  if (def.type === 'boolean') return frame(<Select {...props} value={value === true ? 'true' : value === false ? 'false' : null} options={[{ value: 'true', label: 'Да' }, { value: 'false', label: 'Нет' }]} clearable placeholder="Не выбрано" onValueChange={next => onChange(next === null ? null : next === 'true')} />);
  if (def.type === 'enum' || def.type === 'choice') {
    const options = fieldOptions(def);
    return frame(def.multiple ? <MultiSelect {...props} value={Array.isArray(value) ? value : []} options={options}
      search={options.length > visibleOptionLimit} maxHeight={visibleOptionLimit * 36} contentClassName="lab-option-surface"
      renderItem={option => <span className="block truncate">{option.label}</span>} clearable onValueChange={onChange} />
      : <OptionsSelect {...props} value={present(value) ? string : null} options={options} clearable placeholder="Не выбрано" onValueChange={onChange} />);
  }
  if (def.type === 'number') return frame(<InputNumber {...props} value={typeof value === 'number' ? value : undefined} min={def.settings?.min} max={def.settings?.max} step={def.settings?.integer ? 1 : 10 ** -(def.settings?.precision ?? 2)} onChange={next => onChange(next ?? null)} clearable />);
  if (def.type === 'money') { const money = value as MoneyValue | null; return frame(<div className="lab-field-grid"><InputNumber {...props} value={money?.amount} step={10 ** -(def.settings?.precision ?? 2)} onChange={amount => onChange(amount === undefined ? null : { amount, currency: money?.currency ?? def.settings?.currency ?? 'RUB' })} /><Select size={size} label={externalLabel ? undefined : 'Валюта'} aria-label="Валюта" disabled={disabled} value={money?.currency ?? def.settings?.currency ?? 'RUB'} options={['RUB', 'USD', 'EUR', 'CNY'].map(currency => ({ value: currency, label: currency }))} onValueChange={currency => onChange(money ? { ...money, currency } : null)} /></div>); }
  if (def.type === 'date') return frame(<DatePicker {...props} format="yyyy-MM-dd" value={string} onChangeDate={date => onChange(date ? calendarDay(date) : null)} onClear={() => onChange(null)} />);
  if (def.type === 'time') return frame(<TimeField size={size} label={externalLabel ? 'Время' : caption} value={string} disabled={disabled} onChange={next => onChange(next || null)} />);
  if (def.type === 'datetime') return <DateTimeField size={size} label={caption} value={string} disabled={disabled} onChange={next => onChange(next || null)} />;
  if (def.type === 'employee') return frame(<OptionsSelect {...props} value={string || null} options={employeeOptions(state)} clearable onValueChange={onChange} />);
  if (def.type === 'entity') return frame(<OptionsSelect {...props} value={value == null ? null : String(value)} options={Object.values(state?.candidates ?? {}).filter(candidate => !candidate.mergedInto).map(candidate => ({ value: String(candidate.id), label: String(candidate.values['system:name']?.value ?? 'Кандидат') + ` · ${candidate.id}` }))} clearable onValueChange={next => onChange(next == null ? null : Number(next))} />);
  if (def.type === 'masked' && def.mask) return frame(<Input {...props} inputMode="numeric" placeholder={def.mask.replaceAll('X', '_')} value={string}
    onChange={event => onChange(maskedNumber(event.target.value, def.mask!))} />);
  if (def.type === 'repeat') {
    const entries = Array.isArray(value) ? value as Education[] : [];
    return frame(<div className="lab-stack">
      {!externalLabel && <Text weight="bold">{caption}</Text>}
      {entries.map((item, index) => <div className="lab-actions" key={item.id}>
        <OptionsSelect size={size} label={`Документ об образовании ${index + 1}`} value={item.kind || null}
          disabled={disabled} options={fieldOptions(def)} onValueChange={kind => onChange(entries.map(entry => entry.id === item.id ? { ...entry, kind: kind ?? '' } : entry))} />
        {!disabled && <Button size={Size.Xs} type={Type.Flat} color={Color.Danger}
          onClick={() => onChange(entries.filter(entry => entry.id !== item.id))}>Удалить</Button>}
      </div>)}
      {!disabled && <Button size={size} type={Type.Flat} color={Color.Secondary}
        onClick={() => onChange([...entries, { id: crypto.randomUUID(), kind: '' }])}>Добавить документ</Button>}
      {error && <FieldHint size={size} error>{error}</FieldHint>}
    </div>);
  }
  if (def.type === 'file') {
    const files: StoredFile[] = Array.isArray(value) ? value : value && typeof value === 'object' ? [value as StoredFile] : [];
    return frame(<div className="lab-stack"><InputFiles {...props} value={null} multiple={def.multiple} maxFiles={def.multiple ? 10 : 1} accept={def.settings?.accept || DEFAULT_ACCEPT} maxSize={def.settings?.maxSize ?? 10 * 1024 * 1024} isLoading={busy} onValidationError={issue => setUploadError(issue.message ?? 'Файл не прошёл проверку.')} onChange={async selected => {
      if (!selected?.length) return;
      const validationError = selected.map(file => validateUpload(file, def)).find(Boolean);
      setUploadError(validationError ?? '');
      if (validationError) return;
      setBusy(true);
      try {
        const saved: StoredFile[] = [];
        for (const file of selected) saved.push(await saveFile(file, def));
        onChange(def.multiple ? [...files, ...saved] : saved);
      } catch (cause) {
        showNotification((cause as Error).message, 'error');
      } finally {
        setBusy(false);
      }
    }} />{files.map(file => <div className="lab-actions" key={file.id || file.name}><Text>{file.name}</Text><Button size={Size.Xs} type={Type.Ghost} onClick={async () => { try { const blob = await readFile(file.id); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (cause) { showNotification((cause as Error).message, 'error'); } }}>Скачать</Button>{!disabled && <Button size={Size.Xs} type={Type.Ghost} color={Color.Danger} onClick={() => onChange(files.filter(item => item.id !== file.id))}>Удалить</Button>}</div>)}{uploadError && <FieldHint size={size} error><Text as="span" role="alert">{uploadError}</Text></FieldHint>}</div>);
  }
  if (['textarea', 'comment', 'richtext', 'address'].includes(def.type)) return frame(<div className="lab-stack">{def.type === 'richtext' && !disabled && <div className="lab-actions">{[['Жирный', '**', '**'], ['Курсив', '*', '*'], ['Список', '\n- ', ''], ['Нумерация', '\n1. ', ''], ['Ссылка', '[', '](https://example.com)']].map(([title, prefix, suffix]) => <Button key={title} size={Size.Xs} type={Type.Ghost} onClick={() => { const start = textRef.current?.selectionStart ?? string.length; const end = textRef.current?.selectionEnd ?? start; onChange(string.slice(0, start) + prefix + (string.slice(start, end) || 'текст') + suffix + string.slice(end)); }}>{title}</Button>)}</div>}<TextArea {...props} ref={textRef} rows={4} maxLength={def.settings?.maxLength} value={string} onChange={event => onChange(event.target.value)} />{def.type === 'richtext' && <MarkdownPreview value={string} />}</div>);
  if (def.type === 'phone') return frame(<InputPhone {...props} value={string} onValueChange={onChange} />);
  return frame(<div className="lab-stack"><Input {...props} type={def.type === 'email' ? 'email' : def.type === 'url' ? 'url' : 'text'} maxLength={def.settings?.maxLength} value={string} onChange={event => onChange(event.target.value)} />{def.type === 'url' && /^https?:\/\//.test(string) && <Button asChild type={Type.Ghost} size={Size.Xs}><a href={string} target="_blank" rel="noopener noreferrer">Открыть ссылку</a></Button>}</div>);
}
