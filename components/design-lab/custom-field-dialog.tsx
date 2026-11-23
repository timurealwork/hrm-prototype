'use client';
import { showNotification } from '@/components/hrm/show-notification';
import { useState } from 'react';
import { Button, CheckBox, Color, Input, InputNumber, Modal, Select, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import type { FieldDefinition, FieldType } from '@/lib/hrm/model';
import { createCustomField, customTypes, fieldDependencies } from '@/lib/hrm/custom-fields';
import { updateDefinition } from '@/lib/hrm/commands';
import { FieldValueEditor } from './field-value-editor';

export function CustomFieldDialog({ funnelId, initial, onClose }: { funnelId: string; initial?: FieldDefinition; onClose: () => void }) {
  const { state, transact } = useHrm();
  const [def, setDef] = useState<FieldDefinition>(() => initial ? structuredClone(initial) : { id: '', key: '', source: 'custom', label: '', type: 'text', scope: 'lead', section: 'Пользовательские поля', settings: {} });
  const [step, setStep] = useState(initial ? 'settings' : 'type');
  const [deleting, setDeleting] = useState(false);
  const patch = (next: Partial<FieldDefinition>) => { setDef(current => ({ ...current, ...next })); };
  const settings = def.settings ?? {};
  const settingsPatch = (next: Partial<NonNullable<FieldDefinition['settings']>>) => patch({ settings: { ...settings, ...next } });
  const dependencies = initial ? fieldDependencies(state, initial.id) : [];
  function save() {
    try { transact(next => { if (initial) updateDefinition(next, initial.id, def); else createCustomField(next, funnelId, def); }); onClose(); }
    catch (cause) { showNotification((cause as Error).message, 'error'); }
  }
  return <Modal open size={Size.Sm} className="lab-compact-form" title={initial ? 'Настроить поле' : 'Добавить поле'} onOpenChange={open => { if (!open) onClose(); }} bottomSlot={<div className="lab-actions"><Button type={Type.Ghost} onClick={onClose}>Отмена</Button>{step === 'settings' && <Button onClick={save}>Сохранить поле</Button>}</div>}>
    <div className="lab-stack">
      {step === 'type' ? <><Text>Выберите тип поля</Text><div className="lab-field-grid">{customTypes.map(item => <Button key={item.value} size={Size.Sm} type={Type.Flat} onClick={() => { patch({ type: item.value, defaultValue: undefined, choices: item.value === 'enum' ? [{ id: crypto.randomUUID(), label: '' }] : undefined }); setStep('settings'); }}>{item.label}</Button>)}<Button size={Size.Sm} type={Type.Flat} disabled>Бронирование ресурсов — нет справочника и проверки занятости</Button></div></> : <>
        <Select clearable={false} label="Тип поля" value={def.type} options={customTypes} disabled={!!initial && initial.source !== 'custom'} onValueChange={value => patch({ type: value as FieldType, defaultValue: undefined, choices: value === 'enum' ? def.choices ?? [{ id: crypto.randomUUID(), label: '' }] : undefined })} />
        <Input label="Название" value={def.label} maxLength={100} onChange={event => patch({ label: event.target.value })} />
        <Select clearable={false} label="Область использования" value={def.scope} disabled={!!initial} options={[{ value: 'lead', label: 'Текущее участие · ' + state.funnels.find(item => item.id === funnelId)?.title }, { value: 'candidate', label: 'Общие данные кандидата · все процессы' }]} onValueChange={value => patch({ scope: value as 'lead' | 'candidate' })} />
        <CheckBox label="Обязательное поле" checked={!!def.required} onChange={event => patch({ required: event.target.checked })} />
        <Input label="Подсказка" value={def.hint ?? ''} onChange={event => patch({ hint: event.target.value })} />
        {['text', 'textarea', 'richtext', 'address'].includes(def.type) && <><InputNumber label="Максимальная длина" value={settings.maxLength} min={1} onChange={maxLength => settingsPatch({ maxLength })} /><Input label="Проверка формата (регулярное выражение, необязательно)" value={settings.pattern ?? ''} onChange={event => settingsPatch({ pattern: event.target.value || undefined })} /></>}
        {['number', 'money'].includes(def.type) && <><div className="lab-field-grid"><InputNumber label="Минимум" value={settings.min} onChange={min => settingsPatch({ min })} /><InputNumber label="Максимум" value={settings.max} onChange={max => settingsPatch({ max })} /><InputNumber label="Знаков после запятой" value={settings.precision ?? 2} min={0} max={10} onChange={precision => settingsPatch({ precision })} /></div>{def.type === 'number' ? <CheckBox label="Только целые числа" checked={!!settings.integer} onChange={event => settingsPatch({ integer: event.target.checked, precision: event.target.checked ? 0 : 2 })} /> : <Select clearable={false} label="Валюта по умолчанию" value={settings.currency ?? 'RUB'} options={['RUB', 'USD', 'EUR', 'CNY'].map(value => ({ value, label: value }))} onValueChange={currency => settingsPatch({ currency: currency ?? 'RUB' })} />}</>}
        {def.type === 'enum' && <><CheckBox label="Множественный выбор" checked={!!def.multiple} onChange={event => patch({ multiple: event.target.checked, defaultValue: undefined })} />{(def.choices ?? []).map((option, index) => <div className="lab-actions" key={option.id}><Input label={`Вариант ${index + 1}`} value={option.label} onChange={event => patch({ choices: def.choices!.map(item => item.id === option.id ? { ...item, label: event.target.value } : item) })} /><Button type={Type.Ghost} size={Size.Xs} disabled={index === 0} onClick={() => { const choices = [...def.choices!]; [choices[index - 1], choices[index]] = [choices[index], choices[index - 1]]; patch({ choices }); }}>Выше</Button><Button type={Type.Ghost} size={Size.Xs} disabled={index === def.choices!.length - 1} onClick={() => { const choices = [...def.choices!]; [choices[index], choices[index + 1]] = [choices[index + 1], choices[index]]; patch({ choices }); }}>Ниже</Button><Button type={Type.Ghost} size={Size.Xs} color={Color.Danger} onClick={() => patch({ choices: def.choices!.filter(item => item.id !== option.id) })}>Удалить</Button></div>)}<Button type={Type.Flat} onClick={() => patch({ choices: [...(def.choices ?? []), { id: crypto.randomUUID(), label: '' }] })}>Добавить вариант</Button></>}
        {def.type === 'file' && <><Input label="Допустимые расширения или MIME-типы" value={settings.accept ?? '.pdf,.png,.jpg,.jpeg,.doc,.docx,.txt'} onChange={event => settingsPatch({ accept: event.target.value })} /><InputNumber label="Максимальный размер, МиБ" min={1} value={(settings.maxSize ?? 10485760) / 1048576} onChange={size => settingsPatch({ maxSize: size === undefined ? undefined : size * 1048576 })} /><CheckBox label="Несколько файлов" checked={!!def.multiple} onChange={event => patch({ multiple: event.target.checked })} /></>}
        {def.type !== 'file' && <FieldValueEditor definition={{ ...def, required: false }} value={def.defaultValue} label="Значение по умолчанию" state={state} onChange={defaultValue => patch({ defaultValue })} />}
        {initial && <><Text>Зависимости от нод: {dependencies.length}</Text>{dependencies.map(item => <Text key={item}>{item}</Text>)}<Button color={Color.Danger} type={Type.Flat} onClick={() => setDeleting(true)}>Удалить поле</Button></>}
      </>}
      {deleting && <div className="lab-stack"><Text>Поле будет отключено. Существующие значения сохранятся, публикация зависимых процессов станет недоступна.</Text><div className="lab-actions"><Button type={Type.Ghost} onClick={() => setDeleting(false)}>Отмена</Button><Button color={Color.Danger} onClick={() => { try { transact(next => updateDefinition(next, def.id, { retired: true })); onClose(); } catch (cause) { showNotification((cause as Error).message, 'error'); } }}>Подтвердить удаление</Button></div></div>}
    </div>
  </Modal>;
}
