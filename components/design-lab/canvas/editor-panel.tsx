'use client';
import type { ReactNode } from 'react';
import { Button, Card, Color, Size, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { X } from 'lucide-react';
import './editor-panel.css';

/** Both sides of the canvas share the kit surface, spacing and scroll layout. */
export function EditorPanel({ side, title, heading, leading, actions, footer, onClose, showCloseButton = false, children }: {
  side: 'left' | 'right'; title: string; heading?: ReactNode; leading?: ReactNode; actions?: ReactNode; footer?: ReactNode; onClose?: () => void;
  /** Close control is available for future panel modes, but hidden by default. */
  showCloseButton?: boolean; children: ReactNode;
}) {
  return <Card size={Size.Sm} className={`bp-editor-panel bp-editor-panel-${side}`} role="region" aria-label={title}>
    <Card.Header className="bp-editor-panel-header">
      {leading}
      <Card.HeaderText className="bp-editor-panel-heading">
        {heading ?? <Card.Title as="h2" className="bp-panel-title" variant="b1" weight={TextWeight.Medium}>{title}</Card.Title>}
      </Card.HeaderText>
      {(actions || (showCloseButton && onClose)) && (
        <Card.Actions className="bp-editor-panel-actions">
          {actions}
          {showCloseButton && onClose && (
            <Button
              iconOnly={X}
              size={Size.Xs}
              type={Type.Ghost}
              color={Color.Secondary}
              aria-label={`Закрыть: ${title}`}
              onClick={onClose}
            />
          )}
        </Card.Actions>
      )}
    </Card.Header>
    <Card.Content className="bp-editor-panel-body">{children}</Card.Content>
    {footer && <Card.Footer className="bp-editor-panel-footer">{footer}</Card.Footer>}
  </Card>;
}
