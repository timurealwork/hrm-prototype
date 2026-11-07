'use client';
import { Fragment, useRef, useState } from 'react';
import { Alert, Avatar, Button, CheckBox, Color, DatePicker, DateRange, Input, InputNumber, Modal, ModalType, Text, Type, Size, ListItem, Separator, type DateRangeDateInput } from '@games-alabuga/ui-kit-dev-redesign';
import { format, parseISO } from 'date-fns';
import { ChevronDown, ChevronRight, ChevronUp, GripVertical, ListFilter, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { conditionError, createFilterCondition, filterInputKind, filterOperators, filterValueOptions, findFilterField, type FilterField } from '@/app/proto/lidy/crud-lidov/filter-model';
import { dateTimeFilterInput, dateTimeFilterValue } from '@/app/proto/lidy/crud-lidov/filter-temporal';
import type { Condition, ConditionOperator } from '@/app/proto/lidy/crud-lidov/conditions';
import { presetError, type Preset, type Workspace } from './lead-model';
import { FilterSelect } from './filter-select';
import { Choice } from './kit-field';
import { FilterMultiSelect } from './filter-multi-select';
import { filterValuePrompt } from './filter-value-prompt';

function EmployeeValue({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/u).slice(0, 2).map(part => Array.from(part)[0] ?? '').join('');
  return <span className="lab-filter-employee"><Avatar size={24} initials={initials} aria-hidden="true" /><span>{name}</span></span>;
}

function ConditionInput({ condition: c, field, failure, index, onChange }: { condition: Condition; field: FilterField; failure?: string; index: number; onChange: (patch: Partial<Condition>) => void }) {
  const prompt = filterValuePrompt(field, c.op);
  const missingValue = !c.value?.trim() && !c.values?.length && c.op !== 'between';
  const hintError = failure === 'Укажите корректное значение.' && missingValue ? prompt : failure;
  const feedback = { size: Size.Xs, error: !!failure, hintError };
  const valueLabel = `Значение ${index + 1}`;
  const kind = filterInputKind(field, c.op);
  const options = filterValueOptions(field, c);
  const employeeContent = field.type === 'employee' ? (name: string) => <EmployeeValue name={name} /> : undefined;
  if (kind === 'none') return null;
  if (kind === 'multi') return <FilterMultiSelect size={Size.Xs} error={!!failure} hintError={failure} label={valueLabel} placeholder={prompt} values={c.values ?? []}
    options={options} renderOption={employeeContent} onChange={values => onChange({ values })} />;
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
  const scalar = (key: 'value' | 'from' | 'to', label: string) => {
    const value = c[key] ?? '';
    if (kind === 'date') return <DatePicker {...feedback} key={key} label={prompt} value={value} format="yyyy-MM-dd" onChangeInput={value => onChange({ [key]: value ?? '' })} />;
    if (kind === 'time' || kind === 'datetime') return <Input {...feedback} key={key} label={key === 'value' ? prompt : label} aria-label={label}
      type={kind === 'time' ? 'time' : 'datetime-local'} step={60} labelActive
      hint={kind === 'datetime' ? 'Московское время' : undefined}
      value={kind === 'datetime' ? dateTimeFilterInput(value) : value}
      onChange={event => onChange({ [key]: kind === 'datetime' ? dateTimeFilterValue(event.target.value) : event.target.value })} />;
    if (kind === 'number') return <InputNumber {...feedback} key={key} label={key === 'value' ? undefined : label} placeholder={prompt} aria-label={label} value={value === '' ? undefined : Number(value)} onChange={value => onChange({ [key]: value === undefined ? '' : String(value) })} />;
    if (kind === 'select') return <FilterSelect {...feedback} key={key} ariaLabel={label} placeholder={prompt}
      value={field.type === 'boolean' ? value === 'Да' ? 'true' : value === 'Нет' ? 'false' : value : value}
      options={options.map(value => ({ value,
        label: field.type === 'boolean' ? value === 'true' ? 'Да' : 'Нет' : value,
        content: employeeContent?.(value),
      }))} onChange={value => onChange({ [key]: value ?? '' })} />;
    return <Input {...feedback} key={key} aria-label={label} value={value} placeholder={prompt} hint={field.mask}
      inputMode={field.type === 'masked' ? 'tel' : undefined}
      onChange={e => onChange({ [key]: e.target.value })} />;
  };
  return c.op === 'between' ? <div className="lab-filter-condition-values">{scalar('from', 'От')}{scalar('to', 'До')}</div> : scalar('value', valueLabel);
}

type Section = 'home' | 'create' | 'saved' | 'display';
const sectionTitles = { home: 'Пресеты фильтров', create: 'Новый пресет', saved: 'Сохранённые пресеты', display: 'Настроить отображение' };
const newPreset = (fields: FilterField[]): Preset => ({ id: crypto.randomUUID(), name: '', conditions: [fields.length ? createFilterCondition(fields[0]) : { field: '', op: 'contains', value: '' }], includeArchive: false });

export function FiltersPanel({ presets, hiddenPresetIds = [], initialEditId, active, fields, onUpdate, onClose }: {
  presets: Preset[]; hiddenPresetIds?: string[]; initialEditId?: string; active: string | null; fields: FilterField[];
  onUpdate: (patch: Partial<Workspace>) => void; onClose: () => void;
}) {
  const [section, setSection] = useState<Section>(initialEditId ? 'saved' : 'home');
  const [initial, setInitial] = useState(() => presets.find(p => p.id === initialEditId) ?? newPreset(fields));
  const [draft, setDraft] = useState(() => structuredClone(initial));
  const [editing, setEditing] = useState(!!initialEditId);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Preset | null>(null);
  const [order, setOrder] = useState(() => presets.map(p => p.id));
  const [hidden, setHidden] = useState(() => [...hiddenPresetIds]);
  const dragged = useRef<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; edge: 'before' | 'after' } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const isForm = section === 'create' || section === 'saved' && editing;
  const dirty = section === 'display'
    && (JSON.stringify(order) !== JSON.stringify(presets.map(p => p.id)) || JSON.stringify(hidden) !== JSON.stringify(hiddenPresetIds));
  const validation = presetError(draft, fields);
  const patchCondition = (index: number, patch: Partial<Condition>) => setDraft(previous => ({ ...previous, conditions: previous.conditions.map((c, i) => i === index ? { ...c, ...patch } : c) }));
  function navigate(next: Section) {
    if (next === section) return;
    setSection(next); setEditing(false); setError('');
    const fresh = newPreset(fields); setInitial(fresh); setDraft(structuredClone(fresh));
    setOrder(presets.map(p => p.id)); setHidden([...hiddenPresetIds]);
  }
  function save() {
    const duplicate = draft.name.trim().toLocaleLowerCase('ru-RU') === 'все' || presets.some(p => p.id !== draft.id && p.name.trim().toLocaleLowerCase('ru-RU') === draft.name.trim().toLocaleLowerCase('ru-RU'));
    if (validation || duplicate) { setError(validation || 'Фильтр с таким названием уже существует.'); return; }
    const saved = { ...draft, name: draft.name.trim(), includeArchive: false };
    onUpdate({ presets: presets.some(p => p.id === saved.id) ? presets.map(p => p.id === saved.id ? saved : p) : [...presets, saved], active: saved.id,
      hiddenPresetIds: hiddenPresetIds.filter(id => id !== saved.id) });
    setInitial(saved); setDraft(saved); setEditing(false); setSection('saved'); setError('');
  }
  function move(id: string, target: string, edge = order.indexOf(id) < order.indexOf(target) ? 'after' : 'before') {
    if (id === target) return;
    setOrder(previous => {
      const next = previous.filter(key => key !== id);
      next.splice(next.indexOf(target) + Number(edge === 'after'), 0, id);
      return next;
    });
    setAnnouncement(`${presets.find(preset => preset.id === id)?.name}: позиция ${order.indexOf(target) + 1}`);
  }
  function endDrag() {
    dragged.current = null;
    setDragging(null);
    setDropTarget(null);
  }
  const close = onClose;
  const footer = section !== 'home' && <div className="lab-column-actions">
    <Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={editing ? () => { setDraft(structuredClone(initial)); setError(''); setEditing(false); } : () => navigate('home')}>Назад</Button>
    {isForm && <Button size={Size.Sm} disabled={!!validation} onClick={save}>{editing ? 'Сохранить фильтр' : 'Создать пресет'}</Button>}
    {section === 'display' && <Button size={Size.Sm} disabled={!dirty} onClick={() => {
      onUpdate({ presets: order.flatMap(id => presets.filter(p => p.id === id)), hiddenPresetIds: hidden,
        active: active && hidden.includes(active) ? null : active });
    }}>Сохранить</Button>}
  </div>;
  return <>
    <Modal open type={ModalType.iceBox} size={Size.Sm} title={sectionTitles[section]} {...{ ariaLabel: "Пресеты фильтров" }}
      onOpenChange={open => { if (!open) close(); }} actionSlot={footer}>
      <div className="lab-stack">
      {section === 'home' ? <nav className="lab-column-settings" aria-label="Разделы пресетов">
        <ListItem size={Size.Sm} wrapText={false} iconLeft={Plus} iconRight={ChevronRight} onClick={() => navigate('create')}>Создать пресет</ListItem>
        <ListItem size={Size.Sm} wrapText={false} iconLeft={ListFilter} iconRight={ChevronRight} onClick={() => navigate('saved')}>Сохранённые пресеты</ListItem>
        <ListItem size={Size.Sm} wrapText={false} iconLeft={SlidersHorizontal} iconRight={ChevronRight} onClick={() => navigate('display')}>Настроить отображение</ListItem>
      </nav> : isForm ? <>
        <div className="lab-filter-form">
        <Input size={Size.Xs} label="Название пресета" value={draft.name} maxLength={100} autoFocus
          error={!!error} hintError={error || undefined} onChange={e => { setDraft({ ...draft, name: e.target.value }); setError(''); }} />
        <div className="lab-filter-conditions">
        <Text>Условия</Text>
        {draft.conditions.map((condition, index) => {
          const field = findFilterField(fields, condition.field);
          const failure = conditionError(condition, field);
          return <Fragment key={index}><div className="lab-filter-condition">
            <div className="lab-filter-condition-header">
              <Choice popoverWidth="condition" size={Size.Xs} label="Поле" value={condition.field} options={fields.map(f => ({ value: f.id, label: f.label }))} onChange={id => {
                const selected = findFilterField(fields, id); if (selected) patchCondition(index, createFilterCondition(selected));
              }} />
              <Choice popoverWidth="condition" size={Size.Xs} label="Сравнение" value={condition.op} options={filterOperators(field).map(([value, label]) => ({ value, label: label === 'Один из' ? 'Несколько' : label }))} onChange={op => patchCondition(index, { op: op as ConditionOperator, value: '', values: [], from: '', to: '' })} />
              <Button size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={Trash2} disabled={draft.conditions.length === 1} aria-label={`Удалить условие ${index + 1}`} onClick={() => setDraft({ ...draft, conditions: draft.conditions.filter((_, i) => i !== index) })} />
            </div>
            {field && <ConditionInput condition={condition} field={field} failure={failure || undefined} index={index} onChange={patch => patchCondition(index, patch)} />}
            {!field && failure && <Text role="status">{failure}</Text>}
          </div><Separator role="separator" /></Fragment>;
        })}
        <div><Button size={Size.Xs} type={Type.Flat} color={Color.Brand} disabled={!fields.length} onClick={() => setDraft({ ...draft, conditions: [...draft.conditions, createFilterCondition(fields[0])] })}>Добавить условие</Button></div>
        </div>
        </div>
      </> : section === 'saved' ? <>
        {!presets.length && <Text role="status">Сохранённых фильтров пока нет.</Text>}
        <div className="lab-column-settings" role="list" aria-label="Сохранённые фильтры для редактирования">
          {presets.map(preset => <ListItem key={preset.id} asChild size={Size.Sm} wrapText={false}><div role="listitem" className="lab-filter-manage-row">
            <span>{preset.name}</span>
            <Button size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={Pencil} aria-label={`Редактировать: ${preset.name}`} onClick={() => {
              setInitial(preset); setDraft(structuredClone(preset)); setEditing(true); setError('');
            }} />
            <Button size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={Trash2} aria-label={`Удалить: ${preset.name}`} onClick={() => setDeleting(preset)} />
          </div></ListItem>)}
        </div>
      </> : <>
        <div className="lab-column-settings" role="list" aria-label="Порядок табов фильтров">
          {order.map((id, index) => {
            const preset = presets.find(p => p.id === id);
            if (!preset) return null;
            return <ListItem key={id} asChild size={Size.Sm} wrapText={false}>
            <div role="listitem" className="lab-column-option" data-preset-id={id}
              draggable data-dragging={dragging === id || undefined}
              data-drop-edge={dropTarget?.id === id ? dropTarget.edge : undefined}
              onDragStart={event => {
                dragged.current = id; setDragging(id);
                event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id);
              }}
              onDragEnd={endDrag}
              onDragOver={event => {
                if (!dragged.current) return;
                event.preventDefault(); event.dataTransfer.dropEffect = 'move';
                if (dragged.current === id) { setDropTarget(null); return; }
                const bounds = event.currentTarget.getBoundingClientRect();
                setDropTarget({ id, edge: event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after' });
              }}
              onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropTarget(null); }}
              onDrop={event => {
                event.preventDefault();
                if (dragged.current && dropTarget?.id === id) move(dragged.current, id, dropTarget.edge);
                endDrag();
              }}>
              <span className="lab-column-grip" aria-hidden="true"><GripVertical size={16} /></span>
              <CheckBox size={Size.Sm} title={preset.name} aria-label={preset.name} checked={!hidden.includes(id)}
                onChange={() => setHidden(previous => previous.includes(id) ? previous.filter(key => key !== id) : [...previous, id])} />
              {index > 0 ? <Button className="lab-column-chevron" size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={ChevronUp}
                aria-label={`Выше: ${preset.name}`} onClick={() => move(id, order[index - 1])} /> : <span />}
              {index < order.length - 1 ? <Button className="lab-column-chevron" size={Size.Sm} type={Type.Ghost} color={Color.Inverse} iconOnly={ChevronDown}
                aria-label={`Ниже: ${preset.name}`} onClick={() => move(id, order[index + 1])} /> : <span />}
            </div>
            </ListItem>;
          })}
        </div>
        <Text className="sr-only" role="status" aria-live="polite">{announcement}</Text>
      </>}
      </div>
    </Modal>
    <Modal open={!!deleting} size={Size.Md} title="Удалить фильтр?" onOpenChange={open => { if (!open) setDeleting(null); }} bottomSlot={<div className="lab-create-actions"><Button size={Size.Sm} type={Type.Flat} color={Color.Secondary} onClick={() => setDeleting(null)}>Отмена</Button><Button size={Size.Sm} color={Color.Danger} onClick={() => {
      if (deleting) onUpdate({ presets: presets.filter(p => p.id !== deleting.id), hiddenPresetIds: hiddenPresetIds.filter(id => id !== deleting.id), active: active === deleting.id ? null : active });
      setDeleting(null);
    }}>Удалить фильтр</Button></div>}><Text>Фильтр «{deleting?.name}» будет удалён. Лиды сохранятся.</Text></Modal>
  </>;
}
