'use client';
import type { ReactNode } from 'react';
import { AccordionBlock, BlockVariant, Button, Color, Label, Size, Tooltip, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ArrowDown, ArrowUp, GripVertical, Info, X } from 'lucide-react';

/** Sentence-case display for rule badges; does not alter caller IDs/domain values. */
function formatRuleLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toLocaleUpperCase('ru-RU') + trimmed.slice(1).toLocaleLowerCase('ru-RU');
}

/** Accordion rule block: muted Label + Info tooltip, 32px Button iconOnly actions in headSlot. */
export function RuleSection({
  label,
  description,
  children,
  onRemove,
  dragKey,
  index = 0,
  onDropIndex,
  onUp,
  onDown,
  first,
  last,
  defaultOpen = true,
}: {
  label: string;
  description: string;
  tone?: 'condition' | 'action' | 'output';
  /** @deprecated Surfaces always use AccordionBlock; kept for callers. */
  framed?: boolean;
  children: ReactNode;
  onRemove?: () => void;
  dragKey?: string;
  index?: number;
  onDropIndex?: (from: number) => void;
  onUp?: () => void;
  onDown?: () => void;
  first?: boolean;
  last?: boolean;
  defaultOpen?: boolean;
}) {
  const movable = !!(onUp || onDown);
  const displayLabel = formatRuleLabel(label);
  const hintLabel = `Подсказка: ${displayLabel.toLowerCase()}`;
  const dragHandlers = {
    onDragOver: (event: React.DragEvent) => {
      if (dragKey && event.dataTransfer.types.includes('application/hrm-rule')) event.preventDefault();
    },
    onDrop: (event: React.DragEvent) => {
      if (!dragKey || !onDropIndex) return;
      try {
        const value = JSON.parse(event.dataTransfer.getData('application/hrm-rule'));
        if (value.key === dragKey && Number.isInteger(value.index)) {
          event.preventDefault();
          event.stopPropagation();
          onDropIndex(value.index);
        }
      } catch {
        /* Other canvas drags are handled by React Flow. */
      }
    },
  };
  const title = (
    <Tooltip>
      <Tooltip.Trigger onClick={(event) => event.stopPropagation()}>
        <Label
          size={Size.Xs}
          type={Type.Flat}
          color={Color.Secondary}
          iconRight={Info}
          className="bp-rule-label"
          role="button"
          tabIndex={0}
          aria-label={hintLabel}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              (event.currentTarget as HTMLElement).click();
            }
          }}
        >
          {displayLabel}
        </Label>
      </Tooltip.Trigger>
      <Tooltip.Content title={description} />
    </Tooltip>
  );
  const actions = (movable || onRemove) ? (
    <div className="bp-accordion-actions">
      {movable && dragKey && (
        <Button
          iconOnly={GripVertical}
          size={Size.Xs}
          type={Type.Ghost}
          color={Color.Secondary}
          aria-label={`Переместить ${displayLabel.toLowerCase()}`}
          title="Перетащите или используйте кнопки порядка"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData('application/hrm-rule', JSON.stringify({ key: dragKey, index }));
            event.dataTransfer.effectAllowed = 'move';
            event.stopPropagation();
          }}
        />
      )}
      {movable && (
        <>
          <Button
            iconOnly={ArrowUp}
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Secondary}
            aria-label={`${displayLabel}: выше`}
            title="Выше"
            disabled={first}
            onClick={onUp}
          />
          <Button
            iconOnly={ArrowDown}
            size={Size.Xs}
            type={Type.Ghost}
            color={Color.Secondary}
            aria-label={`${displayLabel}: ниже`}
            title="Ниже"
            disabled={last}
            onClick={onDown}
          />
        </>
      )}
      {onRemove && (
        <Button
          iconOnly={X}
          size={Size.Xs}
          type={Type.Ghost}
          color={Color.Secondary}
          aria-label={`Удалить ${displayLabel.toLowerCase()}`}
          title={`Удалить ${displayLabel.toLowerCase()}`}
          onClick={onRemove}
        />
      )}
    </div>
  ) : undefined;

  return (
    <div className="bp-rule-section" {...dragHandlers}>
      <AccordionBlock
        className="bp-rule-accordion"
        title={title}
        titleProps={{ className: 'bp-accordion-title' }}
        size={Size.Xs}
        variant={BlockVariant.Secondary}
        defaultOpen={defaultOpen}
        headSlot={actions}
      >
        <div className="bp-stack bp-rule-fields">{children}</div>
      </AccordionBlock>
    </div>
  );
}
