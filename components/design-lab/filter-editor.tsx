'use client';

import { Fragment, useState } from 'react';
import { Button, CheckBox, Color, Input, ListItem, Modal, ModalType, Separator, Size, TabsOverflow, Text, Type, type TabsOverflowItem } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronRight, Trash2 } from 'lucide-react';
import { conditionError, createFilterCondition, findFilterField, type FilterField } from '@/app/proto/lidy/crud-lidov/filter-model';
import { comparisonOperatorOptions } from '@/lib/hrm/field-comparison';
import type { Condition, ConditionOperator } from '@/app/proto/lidy/crud-lidov/conditions';
import { allLeadsTab, fallbackActivePresetId, getPresetTabs, presetError, type Preset, type Workspace } from './lead-model';
import { Choice } from './kit-field';
import { ComparisonValueInput } from './comparison-value-input';
import { ColumnSettings, type ColumnOption } from './column-settings';
import { SettingsOrderList } from './settings-order-list';

type PresetTab = 'filter' | 'columns';
const presetTabs: TabsOverflowItem<PresetTab>[] = [{ value: 'filter', label: 'Фильтр' }, { value: 'columns', label: 'Столбцы' }];
type SettingsView = { kind: 'list' } | { kind: 'base'; columns: string[] } | { kind: 'preset'; draft: Preset; editing: boolean; tab: PresetTab };

function editPreset(preset: Preset, options: ColumnOption[]): SettingsView {
  const draft = structuredClone(preset);
  if (draft.columns) {
    draft.columns = draft.columns.filter(id => options.some(option => option.id === id));
    if (!draft.columns.length) delete draft.columns;
  }
  return { kind: 'preset', draft, editing: true, tab: 'filter' };
}

export function FiltersPanel({ presets, hiddenPresetIds = [], allTabIndex, initialEditId, active, fields, baseColumns, columnOptions, onUpdate, onClose }: {
  presets: Preset[];
  hiddenPresetIds?: string[];
  allTabIndex?: number;
  initialEditId?: string;
  active: string | null;
  fields: FilterField[];
  baseColumns: string[];
  columnOptions: ColumnOption[];
  onUpdate: (patch: Partial<Workspace>) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<SettingsView>(() => {
    const preset = presets.find(item => item.id === initialEditId);
    return preset ? editPreset(preset, columnOptions) : { kind: 'list' };
  });
  const [deleting, setDeleting] = useState<Preset | null>(null);
  const [error, setError] = useState('');
  const draft = view.kind === 'preset' ? view.draft : undefined;
  const validation = draft && presetError(draft, fields);
  const byId = new Map(presets.map(preset => [preset.id, preset]));
  const items = getPresetTabs(presets, allTabIndex);

  function backToList() {
    setError('');
    setView({ kind: 'list' });
  }

  function createPreset() {
    const condition: Condition = fields.length ? createFilterCondition(fields[0]) : { field: '', op: 'contains', value: '' };
    setView({ kind: 'preset', editing: false, tab: 'filter', draft: { id: crypto.randomUUID(), name: '', conditions: [condition], includeArchive: false } });
  }

  function patchCondition(index: number, patch: Partial<Condition>) {
    setView(previous => previous.kind === 'preset' ? {
      ...previous, draft: { ...previous.draft, conditions: previous.draft.conditions.map((condition, i) => i === index ? { ...condition, ...patch } : condition) },
    } : previous);
  }

  function savePreset() {
    if (view.kind !== 'preset' || validation || view.draft.columns?.length === 0) return;
    const saved = { ...view.draft, name: view.draft.name.trim() };
    const name = saved.name.toLocaleLowerCase('ru-RU');
    const duplicate = name === 'все' || presets.some(preset => preset.id !== saved.id && preset.name.trim().toLocaleLowerCase('ru-RU') === name);
    if (duplicate) {
      setError('Фильтр с таким названием уже существует.');
      setView({ ...view, tab: 'filter' });
      return;
    }
    onUpdate({
      presets: view.editing ? presets.map(preset => preset.id === saved.id ? saved : preset) : [...presets, saved],
      active: hiddenPresetIds.includes(saved.id) ? active : saved.id,
    });
    backToList();
  }

  function setPresetVisible(id: string, visible: boolean) {
    const hidden = visible ? hiddenPresetIds.filter(key => key !== id) : [...hiddenPresetIds, id];
    const hidingActiveTab = !visible && (active ?? allLeadsTab) === id;
    onUpdate({
      hiddenPresetIds: hidden,
      ...(hidingActiveTab ? { active: fallbackActivePresetId(presets, hidden) } : {}),
    });
  }

  function deletePreset() {
    if (!deleting) return;
    const { id } = deleting;
    const remaining = presets.filter(preset => preset.id !== id);
    const hidden = hiddenPresetIds.filter(key => key !== id);
    onUpdate({
      presets: remaining,
      allTabIndex: items.filter(item => item.id !== id).findIndex(item => item.id === allLeadsTab),
      hiddenPresetIds: hidden,
      active: active === id ? fallbackActivePresetId(remaining, hidden) : active,
    });
    setDeleting(null);
  }

  const title = view.kind === 'list' ? 'Настройка таблицы' : view.kind === 'base' ? 'Колонки вкладки «Все»' : view.editing ? 'Редактировать пресет' : 'Новый пресет';
  const tabs = view.kind === 'preset' ? <TabsOverflow role="group" aria-label="Разделы пресета" size={Size.Sm}
    items={presetTabs} value={view.tab} onValueChange={tab => setView({ ...view, tab })} /> : undefined;
  const footer = <div className="lab-create-actions">
    {view.kind === 'list' ? <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} onClick={createPreset}>Добавить пресет</Button> : <>
      <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={backToList}>Назад</Button>
      {view.kind === 'base' ? <Button size={Size.Sm} disabled={!view.columns.length} onClick={() => { onUpdate({ columns: view.columns }); backToList(); }}>Сохранить</Button>
        : <Button size={Size.Sm} disabled={!!validation || view.draft.columns?.length === 0} onClick={savePreset}>{view.editing ? 'Сохранить' : 'Создать пресет'}</Button>}
    </>}
  </div>;

  return <>
    <Modal open type={ModalType.iceBox} size={Size.Sm} title={title} aria-label={title} aria-hidden={!!deleting || undefined} closeOnEscape={!deleting}
      onOpenChange={open => { if (!open) onClose(); }} headBottomSlot={tabs} actionSlot={footer}>
      {view.kind === 'list' && <div className="lab-table-settings-section">
        <SettingsOrderList label="Сохранённые пресеты" items={items} onReorder={ids => onUpdate({ presets: ids.flatMap(id => byId.get(id) ?? []), allTabIndex: ids.indexOf(allLeadsTab) })}
          renderItem={({ id, label }, grip) => {
            const preset = byId.get(id);
            return <>
              <div className="lab-preset-item">
                <ListItem className="lab-preset-link" size={Size.Sm} wrapText={false} iconRight={ChevronRight}
                  leading={<span className="lab-preset-leading-space" aria-hidden="true" />}
                  onClick={() => setView(preset ? editPreset(preset, columnOptions) : { kind: 'base', columns: baseColumns })}>
                  <span title={label}>{label}</span>
                </ListItem>
                <div className="lab-preset-leading">
                  {grip}
                  <CheckBox size={Size.Xs} aria-label={`Показывать вкладку «${label}»`} checked={!hiddenPresetIds.includes(id)}
                    onChange={event => setPresetVisible(id, event.currentTarget.checked)} />
                </div>
              </div>
              {preset ? <Button className="lab-preset-delete" iconOnly={Trash2} size={Size.Xs} type={Type.Ghost} color={Color.Danger} aria-label={`Удалить: ${label}`}
                onClick={() => setDeleting(preset)} /> : <span className="lab-preset-delete" aria-hidden="true" />}
            </>;
          }}
        />
      </div>}
      {view.kind === 'base' && <ColumnSettings options={columnOptions} value={view.columns} onChange={columns => setView({ kind: 'base', columns })} />}
      {view.kind === 'preset' && <>
        <div className="lab-filter-form" hidden={view.tab !== 'filter'}>
          <Input size={Size.Sm} label="Название пресета" value={view.draft.name} maxLength={100} autoFocus
            error={!!error} hintError={error || undefined} onChange={event => { setView({ ...view, draft: { ...view.draft, name: event.target.value } }); setError(''); }} />
          <div className="lab-filter-conditions">
            <Text>Условия</Text>
            {view.draft.conditions.map((condition, index) => {
              const field = findFilterField(fields, condition.field);
              const failure = conditionError(condition, field);
              return <Fragment key={index}><div className="lab-filter-condition">
                <div className="lab-filter-condition-header">
                  <Choice popoverWidth="condition" size={Size.Sm} label="Поле" value={condition.field} options={fields.map(f => ({ value: f.id, label: f.label }))} onChange={id => {
                    const selected = findFilterField(fields, id); if (selected) patchCondition(index, createFilterCondition(selected));
                  }} />
                  <Choice popoverWidth="condition" size={Size.Sm} label="Сравнение" value={condition.op} options={comparisonOperatorOptions(field)} onChange={op => patchCondition(index, { op: op as ConditionOperator, value: '', values: [], from: '', to: '' })} />
                </div>
                {field && <ComparisonValueInput size={Size.Sm} condition={condition} field={field} failure={failure || undefined} ariaLabel={`Значение ${index + 1}`} onChange={patch => patchCondition(index, patch)} />}
                {!field && failure && <Text role="status">{failure}</Text>}
                <Button className="self-start" size={Size.Xs} type={Type.Ghost} color={Color.Inverse} iconOnly={Trash2} disabled={view.draft.conditions.length === 1} aria-label={`Удалить условие ${index + 1}`} onClick={() => setView({ ...view, draft: { ...view.draft, conditions: view.draft.conditions.filter((_, i) => i !== index) } })} />
              </div><Separator role="separator" /></Fragment>;
            })}
            <Button className="w-full" size={Size.Sm} type={Type.Flat} color={Color.Secondary} disabled={!fields.length} onClick={() => setView({ ...view, draft: { ...view.draft, conditions: [...view.draft.conditions, createFilterCondition(fields[0])] } })}>Добавить условие</Button>
          </div>
        </div>
        <section hidden={view.tab !== 'columns'} aria-label="Столбцы">
          <div className="lab-table-settings-section">
            {view.draft.columns && <div className="lab-table-settings-toolbar">
              <Button size={Size.Xs} type={Type.Flat} color={Color.Secondary}
                onClick={() => setView({ ...view, draft: { ...view.draft, columns: undefined } })}>Как во вкладке «Все»</Button>
            </div>}
            <ColumnSettings options={columnOptions} value={view.draft.columns ?? baseColumns}
              onChange={columns => setView({ ...view, draft: { ...view.draft, columns } })} />
          </div>
        </section>
      </>}
    </Modal>
    {deleting && <Modal open size={Size.Sm} title="Удалить фильтр?" aria-label="Удалить фильтр?" onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="lab-create-actions">
      <Button autoFocus size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={() => setDeleting(null)}>Отмена</Button>
      <Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={deletePreset}>Удалить фильтр</Button>
    </div>}><Text>Фильтр «{deleting.name}» будет удалён. Лиды сохранятся.</Text></Modal>}
  </>;
}
