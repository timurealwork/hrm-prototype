'use client';
import { useState } from 'react';
import { Button, Card, Modal, Size, Text, TextVariant, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { useHrm } from './hrm-prototype-provider';
import { HRM_USER } from './hrm-user';
import { CandidateDialog } from '@/components/design-lab/candidate-dialog';

export function useNotifications() {
  const { state, transact } = useHrm();
  const [open, setOpen] = useState(false); const [lead, setLead] = useState<number | null>(null);
  const entries = Object.values(state.notifications ?? {}).filter(item => item.recipient === HRM_USER.fullName).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { count: entries.filter(item => !item.read).length, show: () => setOpen(true), content: <>
    {open && <Modal open title="Уведомления" size={entries.length ? undefined : Size.Sm} onOpenChange={setOpen}>
      {entries.length === 0 ? <Text as="p" variant={TextVariant.B2}>Уведомлений пока нет</Text> : (
        <div className="lab-stack">
          <Text>Получатель: {HRM_USER.fullName}</Text>
          {entries.map(item => (
            <Card className="lab-task" size={Size.Xs} key={item.id}>
              <Text weight="bold">{item.title}{item.read ? '' : ' · Новое'}</Text>
              <Text>{item.text}</Text>
              <Text variant="c2">{new Date(item.createdAt).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} · Запуск {item.runId}</Text>
              <div className="lab-actions">
                <Button type={Type.Ghost} size={Size.Sm} onClick={() => { setLead(item.leadId); transact(next => { next.notifications![item.id].read = true; }); }}>
                  Открыть кандидата
                </Button>
                {!item.read && <Button type={Type.Ghost} size={Size.Sm} onClick={() => transact(next => { next.notifications![item.id].read = true; })}>Прочитано</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </Modal>}
    {lead !== null && <CandidateDialog key={lead} leadId={lead} onClose={() => setLead(null)} />}
  </> };
}
