'use client';

import type { ReactNode } from 'react';
import { Size, Text, TextVariant, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Collapsible } from 'radix-ui';
import './outlined-accordion.css';

type OutlinedAccordionProps = {
  title: string;
  size?: typeof Size.Sm | typeof Size.Md;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  chevronLeft?: boolean;
  chevronRight?: boolean;
  leadingIcon?: ReactNode;
  headSlot?: ReactNode;
  children: ReactNode;
};

export function OutlinedAccordion({
  title, size = Size.Md, open, defaultOpen, onOpenChange, disabled,
  chevronLeft = true, chevronRight = false, leadingIcon, headSlot, children,
}: OutlinedAccordionProps) {
  const chevron = (side: 'left' | 'right') => <span className={`ds-outlined-accordion-chevron ds-outlined-accordion-chevron-${side}`} aria-hidden="true">
    <ChevronDown className="ds-outlined-accordion-down" size={16} strokeWidth={1.75} />
    <ChevronUp className="ds-outlined-accordion-up" size={16} strokeWidth={1.75} />
  </span>;
  return <Collapsible.Root className="ds-outlined-accordion" data-size={size}
    data-chevron-left={chevronLeft}
    open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} disabled={disabled}>
    <div className="ds-outlined-accordion-head">
      <Collapsible.Trigger type="button" className="ds-outlined-accordion-trigger">
        {chevronLeft && chevron('left')}
        {leadingIcon && <span className="ds-outlined-accordion-leading" aria-hidden="true">{leadingIcon}</span>}
        <Text className="ds-outlined-accordion-title" variant={size === Size.Sm ? TextVariant.H4 : TextVariant.H3}
          weight={TextWeight.Semibold}>{title}</Text>
        {chevronRight && chevron('right')}
      </Collapsible.Trigger>
      {headSlot}
    </div>
    <Collapsible.Content className="ds-outlined-accordion-content">{children}</Collapsible.Content>
  </Collapsible.Root>;
}
