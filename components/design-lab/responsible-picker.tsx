'use client';
import { showNotification } from '@/components/hrm/show-notification';
import { useState } from 'react';
import { Chips, ListItem, Popover, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Check, ChevronDown } from 'lucide-react';

import { OptionPopoverList } from './option-popover-list';

export function ResponsibleProfile({ name, emptyLabel = 'Не назначен' }: { name: string; emptyLabel?: string }) {
  return <span className="lab-responsible-profile">
    <Text as="span" className="lab-responsible-name">{name.trim() || emptyLabel}</Text>
  </span>;
}

export function ResponsiblePicker({ value, options, onChange, label, ariaLabel, cell = false, size = Size.Sm }: {
  value: string | undefined; options: string[]; onChange: (owner: string) => string | null | void; label?: string; ariaLabel?: string; cell?: boolean; size?: Size;
}) {
  const [open, setOpen] = useState(false);
  const display = value === undefined ? 'Выберите' : value || 'Не назначен';
  const items = [...new Set(['', ...options.filter(Boolean)])];
  function select(owner: string) {
    const failure = onChange(owner);
    if (failure) { showNotification(failure, 'error'); return; }
    setOpen(false);
  }
  return <div className="lab-responsible-field" onClick={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    {label && <Text as="span" variant="c1">{label}</Text>}
    <Popover open={open} onOpenChange={setOpen}>
      <Popover.Trigger>{cell
        ? <Chips type={Type.Fill} size={size} scaling={false} className="lab-contact-chip lab-responsible-trigger" aria-label={ariaLabel ?? `${label ?? 'Ответственный'} ${display}`}><ResponsibleProfile name={value ?? ''} emptyLabel={display} /></Chips>
        : <ListItem iconRight={ChevronDown} aria-label={ariaLabel ?? `${label ?? 'Ответственный'} ${display}`}><ResponsibleProfile name={value ?? ''} emptyLabel={display} /></ListItem>
      }</Popover.Trigger>
      <Popover.Content align="start" className="lab-responsible-popover" aria-label="Выбор ответственного">
        <OptionPopoverList options={items} optionLabel={name => name || 'Не назначен'} searchLabel="Поиск ответственного"
          renderOption={name => <ListItem key={name || '__unassigned'} size={Size.Xs} wrapText={false} selected={value === name}
            iconRight={value === name ? Check : undefined} aria-label={name || 'Не назначен'}
            onClick={() => select(name)}><ResponsibleProfile name={name} /></ListItem>} />
      </Popover.Content>
    </Popover>
  </div>;
}
