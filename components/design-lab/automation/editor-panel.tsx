'use client';
import type { ReactNode } from 'react';
import { Card, CloseBtn, Size, TextWeight } from '@games-alabuga/ui-kit-dev-redesign';

/** Both sides of the canvas share the kit surface, spacing and scroll layout. */
export function EditorPanel({ side, title, actions, onClose, children }: {
  side: 'left' | 'right'; title: string; actions?: ReactNode; onClose?: () => void; children: ReactNode;
}) {
  return <Card size={Size.Sm} className={`bp-editor-panel bp-editor-panel-${side}`} role="region" aria-label={title}>
    <Card.Header className="bp-editor-panel-header">
      <Card.HeaderText>
        <Card.Title as="h2" className="bp-panel-title" variant="b1" weight={TextWeight.Medium}>{title}</Card.Title>
      </Card.HeaderText>
      {(actions || onClose) && (
        <Card.Actions>
          {actions}
          {onClose && <CloseBtn size={Size.Sm} aria-label={`Закрыть: ${title}`} onClick={onClose} />}
        </Card.Actions>
      )}
    </Card.Header>
    <Card.Content className="bp-editor-panel-body">{children}</Card.Content>
  </Card>;
}
