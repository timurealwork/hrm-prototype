'use client';
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { Popover, Select, ListItem, SelectTrigger, SelectValue, Size, Text } from '@games-alabuga/ui-kit-dev-redesign';

type Option = { value: string; label: string; content?: ReactNode; icon?: LucideIcon };

export function FilterSelect({ label, value, options, onChange, textValue = false, size = Size.Sm, disabled = false, error, hintError, placeholder = 'Выберите', contentClassName, popoverWidth = 'trigger', ariaLabel }: {
  label?: string; value: string | null; options: Option[]; onChange: (value: string) => void; textValue?: boolean; size?: Size; disabled?: boolean; error?: boolean; hintError?: string; placeholder?: string; contentClassName?: string; popoverWidth?: 'trigger' | 'condition'; ariaLabel?: string;
}) {
  const searchLabel = (label || placeholder).toLocaleLowerCase('ru-RU');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const normalized = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const matches = options.filter(option => option.label.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').includes(normalized));
  const selected = options.find(option => option.value === value);
  function move(event: KeyboardEvent) {
    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : event.key === 'ArrowDown' ? (current + 1) % buttons.length
        : event.key === 'ArrowUp' ? (current - 1 + buttons.length) % buttons.length : null;
    if (next === null || !buttons.length) return;
    event.preventDefault();
    buttons[next]?.focus();
  }
  return <Select label={label} size={size} disabled={disabled} error={error} hintError={hintError} value={value} options={options} clearable={false}
    open={open} onOpenChange={next => { setOpen(next); setQuery(''); }} onValueChange={next => { if (next !== null) onChange(next); }}>
    <SelectTrigger size={size} error={error} isFilled={!!selected}>{ariaLabel && <span className="sr-only">{ariaLabel} </span>}<SelectValue placeholder={placeholder} isFilled={!!selected}>{selected ? <span title={selected.label}>{textValue ? selected.label : selected.content ?? selected.label}</span> : undefined}</SelectValue></SelectTrigger>
    <Popover.Content align="start" side="bottom" sideOffset={4} data-width={popoverWidth} matchTriggerWidth={false} className={['lab-select-popover', contentClassName].filter(Boolean).join(' ')} aria-label={`Выбор — ${searchLabel}`}>
      <Popover.Surface className="lab-filter-options" search={{ value: query, onValueChange: setQuery, onClear: () => setQuery(''),
        placeholder: 'Поиск', 'aria-label': `Поиск — ${searchLabel}`, autoFocus: true,
        emptyMessage: <Text role="status">{options.length ? 'Ничего не найдено' : 'Нет доступных вариантов'}</Text>,
        onKeyDown: event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector('button')?.focus(); }
          if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); onChange(matches[0].value); setOpen(false); }
        } }}>
        {matches.length ? <div ref={list} onKeyDown={move}>
          <Popover.ScrollArea maxHeight={240}>
            {matches.map(option => <ListItem key={option.value} size={Size.Xs} selected={option.value === value} iconLeft={option.icon} iconRight={option.value === value ? Check : undefined}
              onClick={() => { onChange(option.value); setOpen(false); }}>
              {option.content ?? option.label}
            </ListItem>)}
          </Popover.ScrollArea>
        </div> : null}
      </Popover.Surface>
    </Popover.Content>
  </Select>;
}
