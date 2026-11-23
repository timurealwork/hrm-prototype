'use client';

import type { ReactNode } from 'react';
import { Background, BackgroundVariant, MiniMap } from '@xyflow/react';
import { Color, IconButton, Size, Text, TextVariant, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Focus, Map, Minus, Plus, Redo2, Undo2 } from 'lucide-react';
import './canvas-surface.css';

export const CANVAS_MIN_ZOOM = 0.1;
export const CANVAS_MAX_ZOOM = 2.5;

const zoomLimitEpsilon = 1e-6;

export type CanvasHistoryActions = { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };

export function CanvasHistoryControls({ canUndo, canRedo, onUndo, onRedo }: CanvasHistoryActions) {
  return <div className="bp-floating-tools" role="group" aria-label="История изменений">
    <div className="bp-history-tools lab-canvas-tools">
      <IconButton size={Size.Sm} type={Type.Flat} color={Color.Secondary} icon={Undo2} aria-label="Отменить изменение" title="Отменить изменение" disabled={!canUndo} onClick={onUndo} />
      <IconButton size={Size.Sm} type={Type.Flat} color={Color.Secondary} icon={Redo2} aria-label="Повторить изменение" title="Повторить изменение" disabled={!canRedo} onClick={onRedo} />
    </div>
  </div>;
}

export function CanvasGrid() {
  return (
    <Background
      variant={BackgroundVariant.Dots}
      gap={24}
      size={1}
      color="var(--text-basic-hint)"
    />
  );
}

export function CanvasMinimap() {
  return (
    <MiniMap
      position="bottom-right"
      pannable
      zoomable
      className="lab-minimap"
      nodeColor="var(--background-brand-medium-default)"
      maskColor="var(--background-basic-overlay)"
    />
  );
}

export function CanvasControls({
  zoom,
  showMap,
  onToggleMap,
  onZoomIn,
  onZoomOut,
  onFit,
  extraActions,
}: {
  zoom: number;
  showMap: boolean;
  onToggleMap: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  extraActions?: ReactNode;
}) {
  const mapLabel = showMap ? 'Скрыть миникарту' : 'Показать миникарту';
  return (
    <div className="lab-canvas-tools">
      <IconButton
        size={Size.Sm}
        type={Type.Flat}
        color={showMap ? Color.Brand : Color.Secondary}
        icon={Map}
        aria-label={mapLabel}
        title={mapLabel}
        aria-pressed={showMap}
        onClick={onToggleMap}
      />
      <div className="lab-canvas-zoom">
        <IconButton
          size={Size.Sm}
          color={Color.Secondary}
          type={Type.Flat}
          icon={Minus}
          aria-label="Уменьшить масштаб"
          title="Уменьшить масштаб"
          disabled={zoom <= CANVAS_MIN_ZOOM + zoomLimitEpsilon}
          onClick={onZoomOut}
        />
        <Text className="lab-canvas-zoom-value" variant={TextVariant.B3}>{Math.round(zoom * 100)}%</Text>
        <IconButton
          size={Size.Sm}
          color={Color.Secondary}
          type={Type.Flat}
          icon={Plus}
          aria-label="Увеличить масштаб"
          title="Увеличить масштаб"
          disabled={zoom >= CANVAS_MAX_ZOOM - zoomLimitEpsilon}
          onClick={onZoomIn}
        />
      </div>
      <IconButton
        size={Size.Sm}
        color={Color.Secondary}
        type={Type.Flat}
        icon={Focus}
        aria-label="Вписать схему в видимую область"
        title="Вписать схему в видимую область"
        onClick={onFit}
      />
      {extraActions}
    </div>
  );
}
