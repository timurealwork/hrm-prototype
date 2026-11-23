'use client';

import { Fragment, useCallback, useEffect, useId, useState } from 'react';
import { Button, CheckBox, Color, Input, ListItem, Modal, ModalType, Separator, Size, TabsOverflow, Text, TextVariant, TextWeight, Type, type TabsOverflowItem } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus } from 'lucide-react';
import { conditionError, findFilterField, type FilterField } from '@/app/proto/lidy/crud-lidov/filter-model';
import { comparisonOperatorOptions } from '@/lib/hrm/field-comparison';
import type { Condition, ConditionOperator } from '@/app/proto/lidy/crud-lidov/conditions';
import { allLeadsTab, fallbackActivePresetId, getPresetTabs, presetError, type Preset, type Workspace } from './lead-model';
import { FilterSelect } from './filter-select';
import { ComparisonValueInput } from './comparison-value-input';
import { ColumnSettings, type ColumnOption } from './column-settings';
import { SettingsOrderList } from './settings-order-list';

type PresetTab = 'filter' | 'columns' | 'order';
const presetTabs: TabsOverflowItem<PresetTab>[] = [
  { value: 'filter', label: 'Фильтр' },
  { value: 'columns', label: 'Столбцы' },
  { value: 'order', label: 'Порядок' },
];
type DraftCondition = Omit<Condition, 'op'> & { id: string; op: ConditionOperator | '' };
type PresetDraft = Omit<Preset, 'conditions'> & { conditions: DraftCondition[] };
type SettingsView = { kind: 'list' } | { kind: 'preset'; draft: PresetDraft; editing: boolean; tab: PresetTab };

function emptyCondition(): DraftCondition {
  return { id: crypto.randomUUID(), field: '', op: '', value: '' };
}

function editPreset(preset: Preset, options: ColumnOption[]): SettingsView {
  const draft: PresetDraft = { ...preset, conditions: preset.conditions.map((condition, index) => ({ ...condition, id: String(index) })) };
  if (draft.columns) {
    draft.columns = draft.columns.filter(id => options.some(option => option.id === id));
    if (!draft.columns.length) delete draft.columns;
  }
  return { kind: 'preset', draft, editing: true, tab: 'filter' };
}

export function FiltersPanel({ presets, hiddenPresetIds = [], allTabIndex, initialEditId, initialDeleteId, startCreating = false, active, fields, baseColumns, columnOptions, onUpdate, onClose }: {
  presets: Preset[];
  hiddenPresetIds?: string[];
  allTabIndex?: number;
  initialEditId?: string;
  initialDeleteId?: string;
  startCreating?: boolean;
  active: string | null;
  fields: FilterField[];
  baseColumns: string[];
  columnOptions: ColumnOption[];
  onUpdate: (patch: Partial<Workspace>) => void;
  onClose: () => void;
}) {
  const [view, setView] = useState<SettingsView>(() => {
    if (startCreating) {
      return { kind: 'preset', editing: false, tab: 'filter', draft: { id: crypto.randomUUID(), name: '', conditions: fields.length ? [emptyCondition()] : [], includeArchive: false } };
    }
    const preset = presets.find(item => item.id === initialEditId);
    return preset ? editPreset(preset, columnOptions) : { kind: 'list' };
  });
  const deleting = presets.find(item => item.id === initialDeleteId);
  const [submitted, setSubmitted] = useState(false);
  const [duplicateName, setDuplicateName] = useState(false);
  const titleId = useId();
  const labelPresetModal = useCallback((tabs: HTMLDivElement | null) => {
    // The installed Modal does not forward aria attributes to its dialog element.
    const dialog = tabs?.closest('[role="dialog"]');
    dialog?.setAttribute('aria-labelledby', titleId);
    dialog?.querySelector('h2')?.focus({ preventScroll: true });
  }, [titleId]);
  const byId = new Map(presets.map(preset => [preset.id, preset]));
  const items = getPresetTabs(presets, allTabIndex);

  const presetOpen = view.kind === 'preset';
  useEffect(() => {
    if (!presetOpen) return;
    function onEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [onClose, presetOpen]);

  function patchDraft(patch: Partial<PresetDraft>) {
    setView(previous => previous.kind === 'preset' ? { ...previous, draft: { ...previous.draft, ...patch } } : previous);
  }

  function patchCondition(id: string, patch: Partial<DraftCondition>) {
    setView(previous => {
      if (previous.kind !== 'preset') return previous;
      const conditions = previous.draft.conditions.map(condition => condition.id === id ? { ...condition, ...patch } : condition);
      return { ...previous, draft: { ...previous.draft, conditions } };
    });
  }

  function savePreset() {
    if (view.kind !== 'preset' || view.draft.columns?.length === 0) return;
    const conditions = view.draft.conditions.flatMap(({ id: _id, op, ...condition }) => op ? [{ ...condition, op }] : []);
    const saved = { ...view.draft, name: view.draft.name.trim(), conditions };
    setSubmitted(true);
    if (conditions.length !== view.draft.conditions.length || presetError(saved, fields)) {
      setView({ ...view, tab: 'filter' });
      return;
    }
    const name = saved.name.toLocaleLowerCase('ru-RU');
    const duplicate = name === 'все' || presets.some(preset => preset.id !== saved.id && preset.name.trim().toLocaleLowerCase('ru-RU') === name);
    if (duplicate) {
      setDuplicateName(true);
      setView({ ...view, tab: 'filter' });
      return;
    }
    onUpdate({
      presets: view.editing ? presets.map(preset => preset.id === saved.id ? saved : preset) : [...presets, saved],
      active: hiddenPresetIds.includes(saved.id) ? active : saved.id,
    });
    onClose();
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
    onClose();
  }

  if (view.kind === 'preset') {
    const { draft, editing, tab } = view;
    const title = editing ? 'Редактирование пресета' : 'Создание пресета';
    const nameError = duplicateName ? 'Фильтр с таким названием уже существует.' : submitted && !draft.name.trim() ? 'Укажите название фильтра.' : undefined;

    return <Modal open size={Size.Sm} className="lab-preset-modal" withBodyPadding={false} closeOnEscape={false}
      title={<Text id={titleId} as="h2" variant={TextVariant.H3} weight={TextWeight.Semibold} tabIndex={-1}>{title}</Text>}
      onOpenChange={open => { if (!open) onClose(); }}
      slotHead={<TabsOverflow ref={labelPresetModal} className="lab-preset-modal-tabs" role="group" aria-label="Разделы пресета" size={Size.Md}
        items={presetTabs} value={tab} onValueChange={next => setView({ ...view, tab: next })} />}
      bottomSlot={<div className="lab-create-actions">
        <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
        <Button size={Size.Sm} type={Type.Fill} color={Color.Brand} disabled={draft.columns?.length === 0} onClick={savePreset}>{editing ? 'Сохранить' : 'Создать'}</Button>
      </div>}>
      <section className="lab-filter-form" aria-label="Фильтр" hidden={tab !== 'filter'}>
        <Input size={Size.Md} label="Название пресета" aria-label="Название пресета" value={draft.name} maxLength={100} error={!!nameError} hintError={nameError}
          onChange={event => { patchDraft({ name: event.target.value }); setDuplicateName(false); }} />
        {draft.conditions.map((condition, index) => {
          const field = findFilterField(fields, condition.field);
          const comparison = condition.op ? { ...condition, op: condition.op } : undefined;
          const fieldError = !field && (submitted || condition.field) ? condition.field ? 'Поле больше недоступно. Выберите другое поле.' : 'Выберите поле.' : undefined;
          const comparisonError = submitted && field && !comparison ? 'Выберите сравнение.' : undefined;
          return <Fragment key={condition.id}>
            <div className="lab-filter-condition">
              <Text as="h3" variant={TextVariant.H4} weight={TextWeight.Semibold}>Условие</Text>
              <div className="lab-filter-condition-header">
                <FilterSelect popoverWidth="condition" size={Size.Md} label="Поле" placeholder="Поле" value={condition.field || null}
                  options={fields.map(({ id, label }) => ({ value: id, label }))} error={!!fieldError} hintError={fieldError}
                  onChange={id => patchCondition(condition.id, { field: id, op: '', value: condition.field ? '' : condition.value, values: [], from: '', to: '' })} />
                <FilterSelect popoverWidth="condition" size={Size.Md} label="Сравнение" placeholder="Сравнение" value={condition.op || null}
                  options={field ? comparisonOperatorOptions(field) : []} error={!!comparisonError} hintError={comparisonError}
                  onChange={op => patchCondition(condition.id, { op: op as ConditionOperator, value: condition.op ? '' : condition.value, values: [], from: '', to: '' })} />
              </div>
              {field && comparison ? <ComparisonValueInput size={Size.Md} condition={comparison} field={field}
                failure={submitted ? conditionError(comparison, field) : undefined} ariaLabel={`Значение ${index + 1}`} onChange={patch => patchCondition(condition.id, patch)} />
                : <Input size={Size.Md} label="Текст для поиска" aria-label={`Текст для поиска ${index + 1}`} value={condition.value ?? ''}
                  onChange={event => patchCondition(condition.id, { value: event.target.value })} />}
              <Button size={Size.Xs} type={Type.Flat} color={Color.Danger} aria-label={`Удалить условие ${index + 1}`}
                onClick={() => patchDraft({ conditions: draft.conditions.filter(item => item.id !== condition.id) })}>Удалить</Button>
            </div>
            <Separator className="lab-preset-condition-separator" role="separator" />
          </Fragment>;
        })}
        <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} iconLeft={Plus} disabled={!fields.length}
          onClick={() => patchDraft({ conditions: [...draft.conditions, emptyCondition()] })}>Условие</Button>
      </section>
      {(['columns', 'order'] as const).map(section => <section key={section} className="lab-preset-columns" hidden={tab !== section}
        aria-label={section === 'columns' ? 'Столбцы' : 'Порядок'}>
        <ColumnSettings mode={section === 'columns' ? 'visibility' : 'order'} options={columnOptions} value={draft.columns ?? baseColumns}
          onChange={columns => patchDraft({ columns: columns.length === baseColumns.length && columns.every((id, index) => id === baseColumns[index]) ? undefined : columns })} />
      </section>)}
    </Modal>;
  }

  if (initialDeleteId) return deleting && <Modal open size={Size.Sm} title="Удалить фильтр?" aria-label="Удалить фильтр?"
    onOpenChange={open => { if (!open) onClose(); }} bottomSlot={<div className="lab-create-actions">
      <Button autoFocus size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={onClose}>Отмена</Button>
      <Button size={Size.Sm} type={Type.Fill} color={Color.Danger} onClick={deletePreset}>Удалить фильтр</Button>
    </div>}><Text>Фильтр «{deleting.name}» будет удалён. Лиды сохранятся.</Text></Modal>;

  return <Modal open type={ModalType.iceBox} size={Size.Sm} title="Порядок пресетов" aria-label="Порядок пресетов"
    onOpenChange={open => { if (!open) onClose(); }}>
    <SettingsOrderList label="Сохранённые пресеты" items={items} onReorder={ids => onUpdate({ presets: ids.flatMap(id => byId.get(id) ?? []), allTabIndex: ids.indexOf(allLeadsTab) })}
      renderItem={({ id, label }, grip) => <ListItem asChild size={Size.Sm} wrapText={false}>
        <div className="lab-preset-order-item">
          {grip}
          <CheckBox id={`${titleId}-${id}`} size={Size.Xs} aria-label={`Показывать вкладку «${label}»`} checked={!hiddenPresetIds.includes(id)}
            onChange={event => setPresetVisible(id, event.currentTarget.checked)} />
          <label htmlFor={`${titleId}-${id}`} title={label}>{label}</label>
        </div>
      </ListItem>} />
  </Modal>;
}
