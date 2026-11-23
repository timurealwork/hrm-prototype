'use client';

import { useId, useState } from 'react';
import { CheckBox, ListItem, SearchAutocomplete, Size, Text, TextVariant, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';
import { SettingsOrderList } from './settings-order-list';

export type ColumnOption = { id: string; label: string };

export function ColumnSettings({ options, value, onChange, mode }: {
  options: ColumnOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  mode: 'visibility' | 'order';
}) {
  const checkboxId = useId();
  const [query, setQuery] = useState('');
  const showVisibility = mode === 'visibility';
  const search = query.trim().toLocaleLowerCase('ru-RU');
  const labels = new Map(options.map(option => [option.id, option.label]));
  const columnIds = showVisibility ? [...labels.keys()] : value;
  const items = columnIds.flatMap(id => {
    const label = labels.get(id);
    return label?.toLocaleLowerCase('ru-RU').includes(search) ? [{ id, label, movable: !showVisibility }] : [];
  });

  return <div className="lab-table-settings-section">
    {showVisibility && <SearchAutocomplete className="lab-preset-column-search" aria-label="Поиск по столбцам" placeholder="Поиск по столбцам" value={query} onValueChange={setQuery} />}
    <SettingsOrderList label="Столбцы таблицы" items={items} onReorder={onChange} renderItem={({ id, label, movable }, grip) =>
      <ListItem asChild size={Size.Md} wrapText={false}><div className="lab-column-choice">
        {movable && grip}
        {showVisibility ? <>
          <CheckBox id={`${checkboxId}-${id}`} size={Size.Xs} checked={value.includes(id)} scaling={false}
            onChange={event => onChange(event.currentTarget.checked ? [...value, id] : value.filter(key => key !== id))} />
          <label htmlFor={`${checkboxId}-${id}`} title={label}>
            <Text variant={TextVariant.B1} weight={TextWeight.Medium}>{label}</Text>
          </label>
        </> : <Text className="lab-column-order-label" title={label} variant={TextVariant.B1} weight={TextWeight.Medium}>{label}</Text>}
      </div></ListItem>
    } />
    {items.length === 0 && showVisibility && <Text>Столбцы не найдены</Text>}
    {value.length === 0 && <Text role="status">Выберите хотя бы один столбец.</Text>}
  </div>;
}
