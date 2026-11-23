'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { alertController, Button, ButtonDrop, Card, CardVariant, Color, IconButton, Input, Size, Tooltip, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, ChevronUp, Copy, Pipette } from 'lucide-react';
import './color-picker.css';

export type ColorPickerPreset = { value: string | undefined; label: string };
const defaultPresets: readonly ColorPickerPreset[] = [
  { value: undefined, label: 'Автоматический' },
  { value: '#4098e1', label: 'Голубой' },
  { value: '#49ac79', label: 'Зелёный' },
  { value: '#e6992c', label: 'Янтарный' },
  { value: '#d94d41', label: 'Красный' },
  { value: '#3d1625', label: 'Бордовый' },
  { value: '#585ce8', label: 'Фиолетовый' },
  { value: '#4aab9c', label: 'Бирюзовый' },
  { value: '#d6508d', label: 'Розовый' },
  { value: '#89c232', label: 'Салатовый' },
  { value: '#e67229', label: 'Оранжевый' },
  { value: '#46a9cb', label: 'Лазурный' },
];

type Hsv = { hue: number; saturation: number; value: number };
type Rgb = [number, number, number];
type ColorFormat = 'HEX' | 'RGB';
type ScreenColorPicker = new () => { open: (options: { signal: AbortSignal }) => Promise<{ sRGBHex: string }> };
const formats = [{ label: 'HEX', value: 'HEX' }, { label: 'RGB', value: 'RGB' }] satisfies { label: string; value: ColorFormat }[];
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function parseHex(input: string): Rgb | undefined {
  const hex = input.trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return;
  return [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16)) as Rgb;
}

function parseRgb(input: string): Rgb | undefined {
  const match = /^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(input.trim());
  if (!match) return;
  const rgb = match.slice(1).map(Number) as Rgb;
  if (rgb.every(channel => channel <= 255)) return rgb;
}

function rgbToHsv(rgb: Rgb, fallbackHue: number): Hsv {
  const [red, green, blue] = rgb.map(channel => channel / 255);
  const value = Math.max(red, green, blue);
  const difference = value - Math.min(red, green, blue);
  if (!difference) return { hue: fallbackHue, saturation: 0, value };
  const sector = value === red ? (green - blue) / difference
    : value === green ? 2 + (blue - red) / difference : 4 + (red - green) / difference;
  return { hue: (sector * 60 + 360) % 360, saturation: difference / value, value };
}

function hsvToRgb({ hue, saturation, value }: Hsv): Rgb {
  return [5, 3, 1].map(offset => {
    const sector = (offset + hue / 60) % 6;
    return Math.round(255 * value * (1 - saturation * Math.max(0, Math.min(sector, 4 - sector, 1))));
  }) as Rgb;
}

function rgbToHex(rgb: Rgb) {
  return `#${rgb.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

export type ColorPickerProps = {
  value: string | undefined;
  resolvedColor?: string;
  onValueChange: (value: string | undefined) => void;
  presets?: readonly ColorPickerPreset[];
  label?: string;
};

export function ColorPicker({ value, resolvedColor = value ?? '#000000', onValueChange, presets = defaultPresets, label = 'Цвет' }: ColorPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [hsv, setHsv] = useState<Hsv>({ hue: 0, saturation: 0, value: 0 });
  const [format, setFormat] = useState<ColorFormat>('HEX');
  const [textDraft, setTextDraft] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [draggingSwatches, setDraggingSwatches] = useState(false);
  const swatchDrag = useRef<{ pointerId: number; x: number; scrollLeft: number; moved: boolean }>(null);
  const suppressSwatchClick = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const accentSample = useRef<HTMLSpanElement>(null);
  const nativePicker = useRef<HTMLInputElement>(null);
  const eyedropperRequest = useRef<AbortController>(null);
  const panelId = useId();
  const rgb = hsvToRgb(hsv);
  const hex = rgbToHex(rgb);
  const formatted = format === 'HEX' ? hex : rgb.join(', ');
  const parseText = format === 'HEX' ? parseHex : parseRgb;

  useEffect(() => () => eyedropperRequest.current?.abort(), []);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  function currentRgb() {
    const cssColor = getComputedStyle(accentSample.current!).color;
    const channels = cssColor.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)/);
    return parseHex(resolvedColor) ?? (channels ? channels.slice(1).map(channel => Math.round(Number(channel))) as Rgb : rgb);
  }

  function toggleExpanded() {
    if (!expanded) setHsv(rgbToHsv(currentRgb(), hsv.hue));
    setTextDraft(null);
    setCopyFeedback(null);
    setExpanded(!expanded);
  }

  function choosePreset(value: string | undefined) {
    setTextDraft(null);
    onValueChange(value);
    // The resolved automatic color is read when the controls expand again.
    if (!value) setExpanded(false);
    else {
      const next = parseHex(value);
      if (next) setHsv(rgbToHsv(next, hsv.hue));
    }
  }

  function startSwatchDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    suppressSwatchClick.current = false;
    const strip = event.currentTarget;
    if (event.pointerType !== 'mouse' || strip.scrollWidth <= strip.clientWidth) return;
    swatchDrag.current = { pointerId: event.pointerId, x: event.clientX, scrollLeft: strip.scrollLeft, moved: false };
  }

  function moveSwatchDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = swatchDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(distance) < 5) return;
      drag.moved = true;
      suppressSwatchClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDraggingSwatches(true);
    }
    event.currentTarget.scrollLeft = drag.scrollLeft - distance;
  }

  function endSwatchDrag(event: PointerEvent<HTMLDivElement>) {
    if (swatchDrag.current?.pointerId !== event.pointerId) return;
    swatchDrag.current = null;
    setDraggingSwatches(false);
  }

  function applyRgb(next: Rgb) {
    setHsv(rgbToHsv(next, hsv.hue));
    onValueChange(rgbToHex(next));
  }

  function applyHsv(next: Hsv) {
    setTextDraft(null);
    setHsv(next);
    onValueChange(rgbToHex(hsvToRgb(next)));
  }

  function moveCursor(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    applyHsv({ ...hsv, saturation: clamp((event.clientX - bounds.left) / bounds.width), value: clamp(1 - (event.clientY - bounds.top) / bounds.height) });
  }

  function moveCursorByKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 0.1 : 0.01;
    const saturationStep = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0;
    const valueStep = event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0;
    if (!saturationStep && !valueStep) return;
    event.preventDefault();
    applyHsv({ ...hsv, saturation: clamp(hsv.saturation + saturationStep), value: clamp(hsv.value + valueStep) });
  }

  async function pickScreenColor() {
    const EyeDropper = (window as Window & { EyeDropper?: ScreenColorPicker }).EyeDropper;
    if (!EyeDropper) {
      nativePicker.current?.click();
      return;
    }
    eyedropperRequest.current?.abort();
    const request = new AbortController();
    eyedropperRequest.current = request;
    try {
      const { sRGBHex } = await new EyeDropper().open({ signal: request.signal });
      const next = parseHex(sRGBHex);
      if (!request.signal.aborted && next) {
        setTextDraft(null);
        applyRgb(next);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        alertController.show({ message: 'Не удалось открыть пипетку', type: 'error', duration: 5000, closable: true });
      }
    }
  }

  async function copyColor() {
    let feedback = 'Цвет скопирован';
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      feedback = 'Не удалось скопировать цвет';
    }
    setCopyFeedback(feedback);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyFeedback(null), 2000);
  }

  return <div className="ds-color-picker" role="group" aria-label={label}>
    <span ref={accentSample} style={{ color: resolvedColor }} hidden />
    <div className="ds-color-picker-header">
      <div className="ds-color-picker-swatches" role="group" aria-label="Готовые цвета" data-dragging={draggingSwatches || undefined}
        onPointerDown={startSwatchDrag} onPointerMove={moveSwatchDrag} onPointerUp={endSwatchDrag} onPointerCancel={endSwatchDrag}
        onPointerLeave={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) endSwatchDrag(event); }}
        onLostPointerCapture={endSwatchDrag} onClickCapture={event => {
          if (!suppressSwatchClick.current || event.detail === 0) return;
          event.stopPropagation();
          suppressSwatchClick.current = false;
        }}>
        {presets.map(preset => <Button key={preset.value ?? 'automatic'} className="ds-color-picker-preset" type={Type.Flat} size={Size.Xs}
          scaling={false} aria-label={preset.label} title={preset.label} aria-pressed={value?.toLowerCase() === preset.value?.toLowerCase()}
          data-automatic={preset.value === undefined || undefined} style={{ backgroundColor: preset.value }} onClick={() => choosePreset(preset.value)} />)}
      </div>
      <Button className="ds-color-picker-toggle" type={Type.Flat} color={Color.Brand} size={Size.Xs} iconRight={expanded ? ChevronUp : ChevronDown}
        aria-expanded={expanded} aria-controls={panelId} onClick={toggleExpanded}>Свой цвет</Button>
    </div>
    {expanded && <div className="ds-color-picker-custom" id={panelId}>
      <div className="ds-color-picker-plane" role="slider" tabIndex={0} aria-label="Насыщенность и яркость"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.saturation * 100)}
        aria-valuetext={`Насыщенность ${Math.round(hsv.saturation * 100)}%, яркость ${Math.round(hsv.value * 100)}%`}
        style={{ backgroundColor: `hsl(${hsv.hue} 100% 50%)` }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          moveCursor(event);
        }}
        onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) moveCursor(event); }}
        onKeyDown={moveCursorByKey}>
        <span className="ds-color-picker-cursor" style={{ left: `${hsv.saturation * 100}%`, top: `${(1 - hsv.value) * 100}%` }} />
      </div>
      <div className="ds-color-picker-hue-row">
        <IconButton className="ds-color-picker-eyedropper" icon={Pipette} iconSize={16} size={Size.Xs} type={Type.Flat} color={Color.Secondary}
          aria-label="Пипетка" title="Пипетка" onClick={() => void pickScreenColor()} />
        <input ref={nativePicker} type="color" value={hex} className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={event => {
            setTextDraft(null);
            applyRgb(parseHex(event.currentTarget.value)!);
          }} />
        <input className="ds-color-picker-hue" type="range" min={0} max={360} value={Math.round(hsv.hue)} aria-label="Оттенок"
          onChange={event => applyHsv({ ...hsv, hue: event.currentTarget.valueAsNumber })} />
      </div>
      <Card variant={CardVariant.Secondary} size={Size.Xs} className="ds-color-picker-code">
        <ButtonDrop className="ds-color-picker-format" items={formats} value={format} onChange={next => { setFormat(next); setTextDraft(null); }}
          type={Type.Flat} color={Color.Secondary} size={Size.Sm} />
        <Input className="ds-color-picker-input" size={Size.Xs} aria-label={`Код цвета ${format}`} clearable={false} spellCheck={false}
          value={textDraft ?? formatted} error={textDraft !== null && !parseText(textDraft)} onBlur={() => setTextDraft(null)}
          onChange={event => {
            const input = event.currentTarget.value;
            setTextDraft(input);
            const next = parseText(input);
            if (next) applyRgb(next);
          }} />
        <Tooltip open={copyFeedback !== null} onOpenChange={open => { if (!open) setCopyFeedback(null); }}>
          <Tooltip.Trigger>
            <IconButton className="ds-color-picker-copy" icon={Copy} size={Size.Sm} type={Type.Flat} color={Color.Secondary}
              aria-label="Копировать код цвета" onClick={() => void copyColor()} />
          </Tooltip.Trigger>
          {copyFeedback && <Tooltip.Content className="ds-color-picker-copy-feedback" title={copyFeedback} />}
        </Tooltip>
      </Card>
    </div>}
  </div>;
}
