'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Alert, Chips, Color, ListItem, Popover, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check, ChevronDown } from 'lucide-react';

export function ResponsibleProfile({ name, emptyLabel = 'Не назначен' }: { name: string; emptyLabel?: string }) {
  return <span className="lab-responsible-profile">
    <Text as="span" className="lab-responsible-name">{name.trim() || emptyLabel}</Text>
  </span>;
}

export function ResponsiblePicker({ value, options, onChange, label, ariaLabel, cell = false, size = Size.Sm }: {
  value: string | undefined; options: string[]; onChange: (owner: string) => string | null | void; label?: string; ariaLabel?: string; cell?: boolean; size?: Size;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const display = value === undefined ? 'Выберите' : value || 'Не назначен';
  const normalized = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const matches = Array.from(new Set(['', ...options.filter(Boolean)])).filter(name =>
    (name || 'Не назначен').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').includes(normalized));
  function move(event: KeyboardEvent) {
    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : event.key === 'ArrowDown' ? (current + 1) % buttons.length : event.key === 'ArrowUp' ? (current - 1 + buttons.length) % buttons.length : null;
    if (next === null || !buttons.length) return;
    event.preventDefault(); buttons[next]?.focus();
  }
  function select(owner: string) {
    const failure = onChange(owner);
    if (failure) { setError(failure); return; }
    setOpen(false);
  }
  return <div className="lab-responsible-field" onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    {label && <Text as="span" variant="c1">{label}</Text>}
    <Popover open={open} onOpenChange={next => { setOpen(next); setQuery(''); setError(''); }}>
      <Popover.Trigger>{cell
        ? <Chips type={Type.Fill} size={size} scaling={false} className="lab-contact-chip lab-responsible-trigger" aria-label={ariaLabel ?? `${label ?? 'Ответственный'} ${display}`}><ResponsibleProfile name={value ?? ''} emptyLabel={display} /></Chips>
        : <ListItem iconRight={ChevronDown} aria-label={ariaLabel ?? `${label ?? 'Ответственный'} ${display}`}><ResponsibleProfile name={value ?? ''} emptyLabel={display} /></ListItem>
      }</Popover.Trigger>
      <Popover.Content align="start" className="lab-responsible-popover" aria-label="Выбор ответственного" maxHeight="available">
        <Popover.Surface search={{ value: query, onValueChange: setQuery, onClear: () => setQuery(''), placeholder: 'Поиск ответственного', 'aria-label': 'Поиск ответственного', autoFocus: true,
          emptyMessage: <Text role="status">Ответственные не найдены</Text>, onKeyDown: event => {
            if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector('button')?.focus(); }
            if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); select(matches[0]); }
          } }}>
          {matches.length ? <div className="lab-responsible-options" ref={list} onKeyDown={move}>
            {error && <Alert className="lab-inline-alert" type={Color.Danger} title={error} role="alert" />}
            {matches.map(name => <ListItem key={name || '__unassigned'} selected={value === name} iconRight={value === name ? Check : undefined}
              aria-label={name || 'Не назначен'} onClick={() => select(name)}>
              <ResponsibleProfile name={name} />
            </ListItem>)}
          </div> : null}
        </Popover.Surface>
      </Popover.Content>
    </Popover>
  </div>;
}
