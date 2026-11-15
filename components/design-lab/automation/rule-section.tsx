'use client';
import type { ReactNode } from 'react';
import { Card, CardVariant, Color, IconButton, Label, Size, Text, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react';

/** One light rule block: badge, hint and close. Order controls appear only when siblings exist. */
export function RuleSection({
  label,
  description,
  tone = 'condition',
  framed = true,
  children,
  onRemove,
  dragKey,
  index = 0,
  onDropIndex,
  onUp,
  onDown,
  first,
  last,
}: {
  label: string;
  description: string;
  tone?: 'condition' | 'action' | 'output';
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
}) {
  const movable = !!(onUp || onDown);
  const labelColor = tone === 'action' ? Color.Action : tone === 'output' ? Color.Secondary : Color.Info;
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
  const headerLeading = (
    <>
      {movable && dragKey && (
        <IconButton
          icon={GripVertical}
          size={Size.Sm}
          type={Type.Flat}
          color={Color.Secondary}
          aria-label={`Переместить ${label.toLowerCase()}`}
          title="Перетащите или используйте кнопки порядка"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData('application/hrm-rule', JSON.stringify({ key: dragKey, index }));
            event.dataTransfer.effectAllowed = 'move';
            event.stopPropagation();
          }}
        />
      )}
      <Label size={Size.Xs} type={Type.Fill} color={labelColor}>
        {label}
      </Label>
      <Text variant="c1" className="bp-rule-section-description">
        {description}
      </Text>
    </>
  );
  const removeButton = onRemove ? (
    <IconButton
      icon={X}
      size={Size.Sm}
      type={Type.Flat}
      color={Color.Secondary}
      aria-label={`Удалить ${label.toLowerCase()}`}
      title={`Удалить ${label.toLowerCase()}`}
      onClick={onRemove}
    />
  ) : null;
  const body = (
    <>
      <div className="bp-stack">{children}</div>
      {movable && (
        <div className="bp-row bp-rule-order">
          <IconButton
            icon={ArrowUp}
            size={Size.Sm}
            type={Type.Flat}
            color={Color.Secondary}
            aria-label={`${label}: выше`}
            title="Выше"
            disabled={first}
            onClick={onUp}
          />
          <IconButton
            icon={ArrowDown}
            size={Size.Sm}
            type={Type.Flat}
            color={Color.Secondary}
            aria-label={`${label}: ниже`}
            title="Ниже"
            disabled={last}
            onClick={onDown}
          />
        </div>
      )}
    </>
  );

  if (!framed) {
    return (
      <section className="bp-rule-section bp-rule-section-plain" aria-label={label} {...dragHandlers}>
        <header className="bp-rule-section-header">
          {headerLeading}
          {removeButton}
        </header>
        {body}
      </section>
    );
  }

  return (
    <Card
      size={Size.Xs}
      variant={CardVariant.Secondary}
      className="bp-rule-section"
      role="group"
      aria-label={label}
      {...dragHandlers}
    >
      <Card.Header className="bp-rule-section-header">
        {headerLeading}
        {removeButton ? <Card.Actions>{removeButton}</Card.Actions> : null}
      </Card.Header>
      <Card.Content className="bp-rule-section-body">{body}</Card.Content>
    </Card>
  );
}
