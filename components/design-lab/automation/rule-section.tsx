'use client';
import { useState, type DragEvent, type ReactNode } from 'react';
import {
  AccordionBlock,
  BlockVariant,
  Button,
  ButtonDrop,
  Color,
  Label,
  Size,
  Text,
  TextColor,
  TextOverflow,
  TextShade,
  TextVariant,
  TextWeight,
  Tooltip,
  Type,
  type BlockVariantType,
  type ButtonDropItem,
} from '@games-alabuga/ui-kit-dev-redesign';
import { GripVertical, Info } from 'lucide-react';

/** Sentence-case display for rule badges; does not alter caller IDs/domain values. */
function formatRuleLabel(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toLocaleUpperCase('ru-RU') + trimmed.slice(1).toLocaleLowerCase('ru-RU');
}

/**
 * New and incomplete items stay open.
 * A list of four or more may start later configured items collapsed.
 */
export function ruleSectionStartsOpen(configured: boolean, index: number, total: number): boolean {
  if (!configured) return true;
  return total < 4 || index < 2;
}

/** Info control only. Hover and focus open the hint; the click does not toggle the accordion. */
export function RuleHint({ name, text }: { name: string; text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <Label
          size={Size.Xs}
          type={Type.Flat}
          color={Color.Secondary}
          iconOnly={Info}
          className="bp-rule-label bp-rule-info"
          tabIndex={0}
          aria-label={`Справка: ${name}`}
        />
      </Tooltip.Trigger>
      <Tooltip.Content title={text} side="top" align="start" />
    </Tooltip>
  );
}

/** Accordion rule block: title left, object actions right. The kit header owns collapse. */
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
  summary,
  itemNumber,
  configured,
  variant = BlockVariant.Secondary,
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
  /** Selected type or field, visible while the item is collapsed. */
  summary?: string;
  /** 1-based ordinal for repeated triggers, actions, and conditions. */
  itemNumber?: number;
  /** Incomplete items stay expanded even when a long list would collapse them. */
  configured?: boolean;
  variant?: BlockVariantType;
}) {
  const displayLabel = formatRuleLabel(label);
  const identity = itemNumber != null ? `${displayLabel} ${itemNumber}` : displayLabel;
  const open = configured === false ? true : defaultOpen;
  const dragHandlers = {
    onDragOver: (event: DragEvent) => {
      if (dragKey && event.dataTransfer.types.includes('application/hrm-rule')) event.preventDefault();
    },
    onDrop: (event: DragEvent<HTMLDivElement>) => {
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
  const commands: ButtonDropItem[] = [];
  if (onUp || onDown) {
    commands.push(
      {
        value: 'move-up',
        label: `Переместить выше: ${identity}`,
        disabled: Boolean(first) || !onUp,
        onClick: () => onUp?.(),
      },
      {
        value: 'move-down',
        label: `Переместить ниже: ${identity}`,
        disabled: Boolean(last) || !onDown,
        onClick: () => onDown?.(),
      },
    );
  }
  if (onRemove) {
    commands.push({
      value: 'delete',
      label: `Удалить: ${identity}`,
      onClick: onRemove,
    });
  }
  const title = (
    <span className="bp-rule-heading">
      <Label size={Size.Xs} type={Type.Flat} color={Color.Secondary} className="bp-rule-label">
        {identity}
      </Label>
      {description ? <RuleHint name={identity} text={description} /> : null}
    </span>
  );
  const actions = (dragKey || commands.length > 0) ? (
    <div className="bp-accordion-actions" role="group" aria-label={`Команды: ${identity}`}>
      {dragKey ? (
        <Button
          iconOnly={GripVertical}
          size={Size.Xs}
          type={Type.Ghost}
          color={Color.Secondary}
          aria-label={`Переместить: ${identity}`}
          title="Перетащите или откройте меню порядка"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData('application/hrm-rule', JSON.stringify({ key: dragKey, index }));
            event.dataTransfer.effectAllowed = 'move';
            event.stopPropagation();
          }}
        />
      ) : null}
      {commands.length > 0 ? (
        <ButtonDrop
          iconOnly
          size={Size.Xs}
          type={Type.Ghost}
          color={Color.Secondary}
          items={commands}
        />
      ) : null}
    </div>
  ) : undefined;

  return (
    <div className="bp-rule-section" {...dragHandlers}>
      <AccordionBlock
        className="bp-rule-accordion"
        title={title}
        titleProps={{
          as: 'span',
          className: 'bp-accordion-title',
          color: TextColor.Basic,
          shade: TextShade.Secondary,
        }}
        description={summary ? (
          <Text
            as="p"
            variant={TextVariant.B3}
            weight={TextWeight.Regular}
            color={TextColor.Basic}
            shade={TextShade.Secondary}
            overflow={TextOverflow.Word}
          >
            {summary}
          </Text>
        ) : undefined}
        size={Size.Xs}
        variant={variant}
        defaultOpen={open}
        headSlot={actions}
      >
        <div className="bp-stack bp-rule-fields">{children}</div>
      </AccordionBlock>
    </div>
  );
}
