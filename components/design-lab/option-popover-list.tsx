'use client';

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Popover, Text } from '@games-alabuga/ui-kit-dev-redesign';

export const visibleOptionLimit = 8;

export function OptionPopoverList<T>({ options, optionLabel, renderOption, searchLabel, footer, className }: {
  options: readonly T[];
  optionLabel: (option: T) => string;
  renderOption: (option: T) => ReactNode;
  searchLabel: string;
  footer?: ReactNode;
  className?: string;
}) {
  const [query, setQuery] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const searchable = options.length > visibleOptionLimit;
  const normalize = (text: string) => text.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const term = searchable ? normalize(query.trim()) : '';
  const matches = term ? options.filter(option => normalize(optionLabel(option)).includes(term)) : options;
  const empty = <Text role="status">{options.length ? 'Ничего не найдено' : 'Нет доступных вариантов'}</Text>;

  function buttons() {
    return Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
  }
  function move(event: KeyboardEvent) {
    const items = buttons();
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : event.key === 'ArrowDown' ? (current + 1) % items.length
      : event.key === 'ArrowUp' ? (current < 0 ? items.length - 1 : (current + items.length - 1) % items.length) : null;
    if (next === null) return;
    event.preventDefault();
    items[next].focus();
  }

  return <Popover.Surface className={className ? `lab-option-surface ${className}` : 'lab-option-surface'} search={searchable ? {
    value: query, onValueChange: setQuery, onClear: () => setQuery(''),
    placeholder: 'Поиск', 'aria-label': searchLabel, autoFocus: true, emptyMessage: empty,
    onKeyDown: event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); buttons()[0]?.focus(); }
      if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); buttons()[0]?.click(); }
    },
  } : undefined}>
    {matches.length ? <div ref={list} onKeyDown={move} className="lab-option-list"
      style={{ maxBlockSize: `calc(var(--generic-spacing-14) * ${visibleOptionLimit})` }}>
      <Popover.ScrollArea showScrollbar className="lab-option-scroll">{matches.map(renderOption)}</Popover.ScrollArea>
    </div> : (!searchable || footer) && <div className="lab-option-empty">{empty}</div>}
    {footer}
  </Popover.Surface>;
}
