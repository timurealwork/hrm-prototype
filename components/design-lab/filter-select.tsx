'use client';

import { useState, type ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { Popover, Select, ListItem, SelectTrigger, SelectValue, Size, type SelectProps } from '@games-alabuga/ui-kit-dev-redesign';
import { OptionPopoverList } from './option-popover-list';

type Option = { value: string; label: string; content?: ReactNode; icon?: LucideIcon; disabled?: boolean };
type OptionsSelectProps = Pick<SelectProps<string>, 'value' | 'label' | 'size' | 'disabled' | 'error' | 'hint' | 'hintError' | 'required' | 'placeholder' | 'clearable' | 'onValueChange' | 'contentClassName'> & {
  options: readonly Option[];
  textValue?: boolean;
  popoverWidth?: 'trigger' | 'condition';
  ariaLabel?: string;
};

export function OptionsSelect({ label, value, options, onValueChange, textValue = false, size = Size.Sm, error,
  placeholder = 'Выберите', contentClassName, popoverWidth = 'trigger', ariaLabel, clearable = true, ...props }: OptionsSelectProps) {
  const searchLabel = (typeof label === 'string' ? label : ariaLabel ?? placeholder).toLocaleLowerCase('ru-RU');
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value);
  return <Select {...props} label={label} size={size} error={error} value={value ?? null} clearable={clearable}
    open={open} onOpenChange={setOpen} onValueChange={onValueChange}>
    <SelectTrigger size={size} error={error} isFilled={!!selected}>
      {ariaLabel && <span className="sr-only">{ariaLabel} </span>}
      <SelectValue placeholder={placeholder} isFilled={!!selected}>
        {selected ? <span title={selected.label}>{textValue ? selected.label : selected.content ?? selected.label}</span> : undefined}
      </SelectValue>
    </SelectTrigger>
    <Popover.Content align="start" side="bottom" sideOffset={4} data-width={popoverWidth} matchTriggerWidth={false}
      className={['lab-select-popover', contentClassName].filter(Boolean).join(' ')} aria-label={`Выбор — ${searchLabel}`}>
      <OptionPopoverList options={options} optionLabel={option => option.label} searchLabel={`Поиск — ${searchLabel}`}
        renderOption={option => <ListItem key={option.value} size={Size.Xs} wrapText={false} disabled={option.disabled}
          aria-label={option.label} selected={option.value === value} iconLeft={option.icon} iconRight={option.value === value ? Check : undefined}
          onClick={() => { onValueChange?.(option.value); setOpen(false); }}>
          {option.content ?? option.label}
        </ListItem>} />
    </Popover.Content>
  </Select>;
}

export function FilterSelect({ onChange, ...props }: Omit<OptionsSelectProps, 'onValueChange' | 'clearable'> & {
  onChange: (value: string) => void;
}) {
  return <OptionsSelect {...props} clearable={false} onValueChange={next => { if (next !== null) onChange(next); }} />;
}
