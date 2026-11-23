'use client';

import { alertController } from '@games-alabuga/ui-kit-dev-redesign';
import type { ReactNode } from 'react';

type NotificationType = 'success' | 'error' | 'warning' | 'info';

export function showNotification(
  message: string,
  type: NotificationType,
  options?: { description?: string; actions?: ReactNode },
) {
  return alertController.show({ ...options, message, type, duration: 5000, closable: true });
}

export function closeNotification(id: string) {
  alertController.close(id);
}
