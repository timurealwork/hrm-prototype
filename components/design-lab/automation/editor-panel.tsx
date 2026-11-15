'use client';
import type { ReactNode } from 'react';
import { Card, Size, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';

/** Both sides of the canvas share the kit surface, spacing and scroll layout. */
export function EditorPanel({ side, title, actions, children }: {
  side: 'left' | 'right'; title: string; actions?: ReactNode; children: ReactNode;
}) {
  return <Card size={Size.Sm} className={`bp-editor-panel bp-editor-panel-${side}`} role="region" aria-label={title}>
    <Card.Header className="bp-editor-panel-header"><Card.HeaderText><Card.Title as="h2" className="bp-panel-title" variant="b1" weight={TextWeight.Medium}>{title}</Card.Title></Card.HeaderText>{actions && <Card.Actions>{actions}</Card.Actions>}</Card.Header>
    <Card.Content className="bp-editor-panel-body">{children}</Card.Content>
  </Card>;
}
