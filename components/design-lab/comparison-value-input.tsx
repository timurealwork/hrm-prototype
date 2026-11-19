'use client';

import { Avatar, DatePicker, DateRange, Input, InputNumber, type DateRangeDateInput, type Size } from '@games-alabuga/ui-kit-dev-redesign';
import { format, parseISO } from 'date-fns';
import { filterInputKind, filterValueOptions, type ComparisonField, type FieldComparison } from '@/lib/hrm/field-comparison';
import { dateTimeFilterInput, dateTimeFilterValue } from '@/app/proto/lidy/crud-lidov/filter-temporal';
import { FilterSelect } from './filter-select';
import { FilterMultiSelect } from './filter-multi-select';
import { filterValuePrompt } from './filter-value-prompt';

function EmployeeValue({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0] ?? '').join('');
  return <span className="lab-filter-employee"><Avatar size={24} initials={initials} aria-hidden="true" /><span>{name}</span></span>;
}

export function ComparisonValueInput({ condition: c, field, failure, label, ariaLabel, size, optionLabel = value => value, onChange }: {
  condition: FieldComparison; field: ComparisonField; failure?: string; label?: string; ariaLabel?: string; size: Size;
  optionLabel?: (value: string) => string; onChange: (patch: Partial<FieldComparison>) => void;
}) {
  const prompt = filterValuePrompt(field, c.op);
  const missingValue = !c.value?.trim() && !c.values?.length && c.op !== 'between';
  const hintError = failure === 'Укажите корректное значение.' && missingValue ? prompt : failure;
  const feedback = { size, error: !!failure, hintError };
  const valueLabel = label ?? ariaLabel ?? 'Значение';
  const kind = filterInputKind(field, c.op);
  const options = filterValueOptions(field, c);
  const employeeContent = field.type === 'employee' ? (name: string) => <EmployeeValue name={optionLabel(name)} /> : undefined;
  if (kind === 'none') return null;
  if (kind === 'multi') return <FilterMultiSelect size={size} error={!!failure} hintError={failure} label={valueLabel} placeholder={label ? undefined : prompt} values={c.values ?? []}
    options={options} optionLabel={optionLabel} renderOption={employeeContent} onChange={values => onChange({ values })} />;
  if (c.op === 'between' && (kind === 'date' || kind === 'datetime')) {
    const date = (value: string | undefined) => value ? parseISO(kind === 'datetime' ? dateTimeFilterInput(value) : value) : undefined;
    const serialize = (value?: DateRangeDateInput) => {
      if (!value) return '';
      const native = value instanceof Date ? value : value.toDate();
      return kind === 'datetime' ? dateTimeFilterValue(format(native, "yyyy-MM-dd'T'HH:mm")) : format(native, 'yyyy-MM-dd');
    };
    return <DateRange {...feedback} placeholderStart="Дата с" placeholderEnd="Дата по" showTimeBar={kind === 'datetime'}
      hint={kind === 'datetime' ? 'Московское время' : undefined}
      value={{ start: date(c.from), end: date(c.to) }}
      onChange={({ start, end }) => onChange({ from: serialize(start), to: serialize(end) })} />;
  }
  const scalar = (key: 'value' | 'from' | 'to', inputLabel: string) => {
    const value = c[key] ?? '';
    if (kind === 'date') return <DatePicker {...feedback} key={key} label={label ?? prompt} value={value} format="yyyy-MM-dd" onChangeInput={value => onChange({ [key]: value ?? '' })} />;
    if (kind === 'time' || kind === 'datetime') return <Input {...feedback} key={key} label={key === 'value' ? label ?? prompt : inputLabel} aria-label={inputLabel}
      type={kind === 'time' ? 'time' : 'datetime-local'} step={60} labelActive
      hint={kind === 'datetime' ? 'Московское время' : undefined}
      value={kind === 'datetime' ? dateTimeFilterInput(value) : value}
      onChange={event => onChange({ [key]: kind === 'datetime' ? dateTimeFilterValue(event.target.value) : event.target.value })} />;
    if (kind === 'number') return <InputNumber {...feedback} key={key} label={key === 'value' ? label : inputLabel} placeholder={prompt} aria-label={inputLabel} value={value === '' ? undefined : Number(value)} onChange={value => onChange({ [key]: value === undefined ? '' : String(value) })} />;
    if (kind === 'select') return <FilterSelect {...feedback} key={key} label={label} ariaLabel={label ? undefined : inputLabel} placeholder={prompt}
      value={field.type === 'boolean' ? value === 'Да' ? 'true' : value === 'Нет' ? 'false' : value : value}
      options={options.map(value => ({ value,
        label: field.type === 'boolean' ? value === 'true' ? 'Да' : 'Нет' : optionLabel(value),
        content: employeeContent?.(value),
      }))} onChange={value => onChange({ [key]: value ?? '' })} />;
    return <Input {...feedback} key={key} label={label} aria-label={inputLabel} value={value} placeholder={prompt} hint={field.mask}
      inputMode={field.type === 'masked' ? 'tel' : undefined}
      onChange={e => onChange({ [key]: e.target.value })} />;
  };
  return c.op === 'between' ? <div className="lab-filter-condition-values">{scalar('from', 'От')}{scalar('to', 'До')}</div> : scalar('value', valueLabel);
}

