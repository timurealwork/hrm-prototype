'use client';

import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Text, TextColor, TextShade, TextVariant, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';
import './lead-kanban.css';

const accents: Record<string, string> = {
  generic: 'var(--text-basic-hint)', brand: 'var(--text-brand-heavy)', info: 'var(--text-info-heavy)',
  positive: 'var(--text-positive-heavy)', warning: 'var(--text-warning-heavy)', danger: 'var(--text-danger-heavy)',
};
const defaults = ['generic', 'info', 'brand', 'positive'];

export function stageAccent(color: string | undefined, index: number) {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return color;
  return accents[color ?? defaults[Math.min(index, defaults.length - 1)]] ?? accents.generic;
}

export function KanbanColumn({ title, accent, leading, indicator, trailing, children, className = '', ...props }: Omit<ComponentProps<'section'>, 'title'> & {
  title: ReactNode; accent: string; leading?: ReactNode; indicator?: ReactNode; trailing?: ReactNode;
}) {
  return <section {...props} className={`lab-kanban-column ${className}`} style={{ ...props.style, '--kanban-stage-accent': accent } as CSSProperties}>
    <header className="lab-kanban-column-header">
      {leading}
      {indicator ?? <span className="lab-kanban-stage-icon" aria-hidden="true" />}
      <Text as="h2" variant={TextVariant.B1} weight={TextWeight.Medium} color={TextColor.Basic}
        shade={TextShade.Primary} className="lab-kanban-column-title">{title}</Text>
      {trailing}
    </header>
    <div className="lab-kanban-column-cards">{children}</div>
  </section>;
}
