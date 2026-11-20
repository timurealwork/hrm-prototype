'use client';
import { useEffect, useRef, useState } from 'react';
import { Button, Color, Size, Tooltip, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Copy } from 'lucide-react';

export function ContactChip({ value, label, showCopyIcon = false, size = Size.Sm }: { value: string; label: string; showCopyIcon?: boolean; size?: Size }) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try { await navigator.clipboard.writeText(value); setMessage('Скопировано'); }
    catch { setMessage('Не удалось скопировать'); }
    timer.current = setTimeout(() => setMessage(''), 2000);
  }
  return <Tooltip open={!!message} onOpenChange={open => { if (!open) setMessage(''); }}>
    <Tooltip.Trigger>
      <Button className="lab-contact-copy-button" size={size} type={Type.Flat} color={Color.Brand} scaling={false} iconRight={showCopyIcon ? Copy : undefined}
        aria-label={`Копировать ${label}: ${value}`} onDoubleClick={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); void copy(); }}>{value}</Button>
    </Tooltip.Trigger>
    <Tooltip.Content title={message} maxWidth={160} />
  </Tooltip>;
}
