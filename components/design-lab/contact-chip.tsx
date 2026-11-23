'use client';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Copy } from 'lucide-react';
import { showNotification } from '@/components/hrm/show-notification';

export function ContactChip({ value, label, showCopyIcon = false, size = Size.Sm }: { value: string; label: string; showCopyIcon?: boolean; size?: Size }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      showNotification('Контакт скопирован.', 'success');
    } catch {
      showNotification('Не удалось скопировать. Попробуйте ещё раз.', 'error');
    }
  }
  return <Button className="lab-contact-copy-button" size={size} type={Type.Flat} color={Color.Brand} scaling={false} iconRight={showCopyIcon ? Copy : undefined}
    aria-label={`Копировать ${label}: ${value}`} onDoubleClick={event => event.stopPropagation()}
    onClick={event => { event.stopPropagation(); void copy(); }}>{value}</Button>;
}
