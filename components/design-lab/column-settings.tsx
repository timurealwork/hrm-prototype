'use client';

import { useId, useState } from 'react';
import { CheckBox, Input, ListItem, Size, Text, TextVariant, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';
import { Search } from 'lucide-react';
import { SettingsOrderList } from './settings-order-list';

export type ColumnOption = { id: string; label: string };

export function ColumnSettings({ options, value, onChange }: {
  options: ColumnOption[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const checkboxId = useId();
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase('ru-RU');
  const labels = new Map(options.map(option => [option.id, option.label]));
  const items = [...new Set([...value, ...labels.keys()])].flatMap(id => {
    const label = labels.get(id);
    return label?.toLocaleLowerCase('ru-RU').includes(search) ? [{ id, label, movable: !search && value.includes(id) }] : [];
  });

  return <div className="lab-table-settings-section">
    <Input size={Size.Sm} iconLeft={Search} aria-label="Поиск столбцов" placeholder="Найти столбец" value={query} clearable
      onChange={event => setQuery(event.target.value)} onClear={() => setQuery('')} />
    <SettingsOrderList label="Столбцы таблицы" items={items} onReorder={onChange} renderItem={({ id, label }, grip) =>
      <ListItem asChild size={Size.Sm} wrapText={false}><div className="lab-column-choice">
        {grip}
        <CheckBox id={`${checkboxId}-${id}`} size={Size.Xs} checked={value.includes(id)} onChange={event => {
          onChange(event.currentTarget.checked ? [...value, id] : value.filter(key => key !== id));
        }} />
        <label htmlFor={`${checkboxId}-${id}`} title={label}>
          <Text variant={TextVariant.B2} weight={TextWeight.Medium}>{label}</Text>
        </label>
      </div></ListItem>
    } />
    {items.length === 0 && <Text>Столбцы не найдены</Text>}
    {value.length === 0 && <Text role="status">Выберите хотя бы один столбец.</Text>}
  </div>;
}
