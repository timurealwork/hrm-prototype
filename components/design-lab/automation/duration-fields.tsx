'use client';

import { EditorNumber } from './editor-field';

const units = [
  { label: 'Дни', seconds: 86400 },
  { label: 'Часы', seconds: 3600 },
  { label: 'Минуты', seconds: 60 },
  { label: 'Секунды', seconds: 1 },
];

export function DurationFields({ value, onChange, withDays = false, error }: {
  value?: number;
  onChange: (seconds: number) => void;
  withDays?: boolean;
  error?: boolean;
}) {
  const duration = Math.max(0, Math.round(value ?? 0));
  const fields = withDays ? units : units.slice(1);
  return <div className="bp-stack">
    {fields.map(({ label, seconds }, index) => {
      const limit = index === 0 ? undefined : fields[index - 1].seconds / seconds - 1;
      const amount = Math.floor(duration / seconds);
      const part = limit === undefined ? amount : amount % (limit + 1);
      return <EditorNumber key={label} label={label} min={0} max={limit} step={1} value={part} error={error}
        onChange={value => {
          const next = Math.max(0, Math.min(limit ?? Infinity, Math.floor(value ?? 0)));
          onChange(duration + (next - part) * seconds);
        }} />;
    })}
  </div>;
}
