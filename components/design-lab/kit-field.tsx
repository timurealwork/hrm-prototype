'use client';
import { Size } from '@games-alabuga/ui-kit-dev-redesign';

import { FilterSelect } from './filter-select';

export function Choice({ label, value, options, onChange, disabled = false, size, popoverWidth }: {
  label: string; value: string; options: readonly string[] | { value: string; label: string }[];
  onChange: (value: string) => void; disabled?: boolean; size?: Size; popoverWidth?: 'trigger' | 'condition';
}) {
  return <FilterSelect popoverWidth={popoverWidth} label={label} size={size ?? Size.Md} value={value} disabled={disabled} placeholder="Выберите"
    options={options.map(option => {
      const item = typeof option === 'string' ? { value: option, label: option || 'Не назначен' } : option;
      return item;
    })}
    onChange={onChange} />;
}
