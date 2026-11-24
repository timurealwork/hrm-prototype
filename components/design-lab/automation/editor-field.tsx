'use client';
import type { ComponentProps } from 'react';
import { Input, InputNumber, Size, TextArea } from '@games-alabuga/ui-kit-dev-redesign';
import { fields as catalogFields, type ProcessField } from '@/lib/automation/model';
import { FilterSelect, OptionsSelect } from '../filter-select';

const catalogLabels = new Map(catalogFields.map((field) => [field.value, field.label]));

/** Prefer a human title. A definition that only repeats its key falls back to the process catalog. */
export function readableFieldLabel(field: { value: string; label?: string }) {
  const label = field.label?.trim();
  if (label && label !== field.value) return label;
  return catalogLabels.get(field.value) ?? label ?? field.value;
}

export function fieldChoices(list: readonly ProcessField[]) {
  return list.map((field) => ({ value: field.value, label: readableFieldLabel(field) }));
}

type ChoiceOption = string | { value: string; label: string };

/** Kit select: the floating label lives inside the control. */
const unavailableChoiceHint = 'Выберите доступный вариант.';

export function EditorChoice({
  label,
  value,
  options,
  onChange,
  disabled = false,
  size = Size.Sm,
  placeholder = 'Не выбрано',
  error = false,
  hintError,
}: {
  label: string;
  value: string;
  options: readonly ChoiceOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  size?: Size;
  placeholder?: string;
  error?: boolean;
  hintError?: string;
}) {
  const callerOptions = options.map((option) => {
    const item = typeof option === 'string' ? { value: option, label: option || 'Не назначен' } : option;
    return { value: item.value, label: readableFieldLabel(item) };
  });
  const unavailable = Boolean(value) && !callerOptions.some((option) => option.value === value);
  const selectOptions = unavailable
    ? [{ value, label: `${readableFieldLabel({ value, label: value })} · недоступно` }, ...callerOptions]
    : callerOptions;
  return (
    <FilterSelect
      label={label}
      size={size}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      error={error || unavailable}
      hintError={unavailable ? hintError ?? unavailableChoiceHint : hintError}
      options={selectOptions}
      onChange={onChange}
    />
  );
}

export function EditorInput({ label, size = Size.Sm, ...props }: ComponentProps<typeof Input> & { label: string }) {
  return <Input {...props} label={label} size={size} />;
}

export function EditorNumber({ label, size = Size.Sm, ...props }: ComponentProps<typeof InputNumber> & { label: string }) {
  return <InputNumber {...props} label={label} size={size} />;
}

export function EditorTextArea({ label, size = Size.Sm, ...props }: ComponentProps<typeof TextArea> & { label: string }) {
  return <TextArea {...props} label={label} size={size} />;
}

export function EditorSelect({
  label,
  size = Size.Sm,
  options,
  value,
  onValueChange,
  disabled,
  placeholder = 'Не выбрано',
  clearable,
}: {
  label: string;
  size?: Size;
  options: { value: string; label: string }[];
  value?: string | null;
  onValueChange: (value: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
  clearable?: boolean;
}) {
  return (
    <OptionsSelect
      label={label}
      size={size}
      options={options}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      clearable={clearable}
      onValueChange={onValueChange}
    />
  );
}
