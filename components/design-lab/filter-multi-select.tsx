'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button, Color, Counter, CounterVariant, ListItem, Popover, Select, SelectTrigger, SelectValue, Size, Tag, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';

function SelectedTags({ values, optionLabel }: { values: string[]; optionLabel: (value: string) => string }) {
  const container = useRef<HTMLSpanElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const [visibleCount, setVisibleCount] = useState(values.length);
  const signature = JSON.stringify(values.map(value => [value, optionLabel(value)]));
  useLayoutEffect(() => {
    const root = container.current, ruler = measure.current;
    if (!root || !ruler) return;
    function update() {
      const widths = Array.from(ruler!.querySelectorAll<HTMLElement>('[data-tag]')).map(node => node.getBoundingClientRect().width);
      const gap = parseFloat(getComputedStyle(ruler!).columnGap) || 0;
      const available = root!.clientWidth;
      const total = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
      if (total <= available) { setVisibleCount(widths.length); return; }
      const counterWidth = ruler!.querySelector<HTMLElement>('[data-counter]')?.getBoundingClientRect().width ?? 0;
      let used = 0, count = 0;
      for (const width of widths) {
        if (used + width + gap + counterWidth > available) break;
        used += width + gap; count++;
      }
      setVisibleCount(count);
    }
    update();
    const observer = new ResizeObserver(update);
    observer.observe(root); observer.observe(ruler);
    return () => observer.disconnect();
  }, [signature]);
  const count = Math.min(visibleCount, values.length);
  return <span ref={container} className="lab-filter-tags">
    <span className="lab-filter-tags-line">
      {values.slice(0, count).map(value => <Tag key={value} size={Size.Sm}>{optionLabel(value)}</Tag>)}
      {count < values.length && <Counter size={Size.Sm} variant={CounterVariant.Neutral} count={values.length - count}
        aria-label={`Ещё выбрано: ${values.length - count}`} title={values.slice(count).map(optionLabel).join(', ')} />}
    </span>
    <span ref={measure} className="lab-filter-tags-measure" aria-hidden="true">
      {values.map(value => <Tag key={value} size={Size.Sm} data-tag>{optionLabel(value)}</Tag>)}
      <Counter size={Size.Sm} variant={CounterVariant.Neutral} count={values.length} data-counter />
    </span>
  </span>;
}

export function FilterMultiSelect({ label, values, options, error, hintError, onChange, renderOption, optionLabel = value => value, size = Size.Sm, placeholder }: {
  label: string; values: string[]; options: string[]; error?: boolean; hintError?: string; onChange: (values: string[]) => void; renderOption?: (value: string) => ReactNode; optionLabel?: (value: string) => string; size?: Size; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const normalized = query.trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  const matches = options.filter(option => optionLabel(option).toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').includes(normalized));
  const toggle = (value: string) => onChange(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  function move(event: KeyboardEvent) {
    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : event.key === 'ArrowDown' ? (current + 1) % buttons.length : event.key === 'ArrowUp' ? (current - 1 + buttons.length) % buttons.length : null;
    if (next === null || !buttons.length) return;
    event.preventDefault(); buttons[next]?.focus();
  }
  return <Select label={placeholder ? undefined : label} size={size} error={error} hintError={hintError} value={values.length ? '__selected' : null}
    clearable={false} open={open} onOpenChange={next => { setOpen(next); setQuery(''); }}>
    <SelectTrigger size={size} error={error} isFilled={!!values.length}>
      {placeholder && <span className="sr-only">{label} </span>}
      <SelectValue placeholder={placeholder ?? 'Выберите значения'} isFilled={!!values.length}>
        {values.length ? <SelectedTags values={values} optionLabel={optionLabel} /> : undefined}
      </SelectValue>
    </SelectTrigger>
    <Popover.Content align="start" sideOffset={4} matchTriggerWidth className="lab-select-popover" aria-label={`Выбор — ${label.toLocaleLowerCase('ru-RU')}`}>
      <Popover.Surface search={{ value: query, onValueChange: setQuery, onClear: () => setQuery(''), placeholder: 'Поиск',
        'aria-label': `Поиск — ${label.toLocaleLowerCase('ru-RU')}`, autoFocus: true,
        onKeyDown: event => {
          if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector('button')?.focus(); }
          if (event.key === 'Enter' && matches.length === 1) { event.preventDefault(); toggle(matches[0]); }
        } }}>
        <div ref={list} onKeyDown={move}>
          {matches.length ? <Popover.ScrollArea maxHeight={240}>
            {matches.map(option => <ListItem key={option} size={Size.Xs} checkbox selected={values.includes(option)} onClick={() => toggle(option)}>{renderOption?.(option) ?? optionLabel(option)}</ListItem>)}
          </Popover.ScrollArea> : <Text role="status">{options.length ? 'Ничего не найдено' : 'Нет доступных вариантов'}</Text>}
        </div>
        <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} disabled={!values.length} onClick={() => onChange([])}>Сбросить все</Button>
      </Popover.Surface>
    </Popover.Content>
  </Select>;
}
