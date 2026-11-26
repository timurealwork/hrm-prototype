'use client';

import { setProfileLinked, useLinkedProfiles } from '@/lib/hrm/linked-profile';
import { Button, Card, Color, Label, Size, Text, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { showNotification } from '@/components/hrm/show-notification';

const platforms = [
  { id: 'hh', name: 'hh.ru', contact: 'recruiter@example.com', label: 'Привязать профиль hh.ru', notice: 'Профиль hh.ru привязан.' },
  { id: 'avito', name: 'Avito', contact: '+7 (000) 000-00-00', label: 'Привязать профиль avito.ru', notice: 'Профиль avito.ru привязан.' },
] as const;

type Platform = (typeof platforms)[number];

export function ProfileSettingsPage() {
  const linked = useLinkedProfiles();

  function link(platform: Platform) {
    setProfileLinked(platform.id, true);
    showNotification(platform.notice, 'success');
  }

  function unlink(platform: Platform) {
    setProfileLinked(platform.id, false);
    showNotification(`Профиль ${platform.name} отвязан.`, 'success');
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col items-start gap-4 overflow-auto py-4">
      <Text as="h1" variant={TextVariant.H2} weight={TextWeight.Semibold}>Настройки профиля</Text>
      <Card size={Size.Sm} className="w-full max-w-[420px]">
        <Card.Content>
          <div className="flex flex-col items-stretch gap-3">
            {platforms.map(platform => linked[platform.id] ? (
              <div key={platform.id} className="flex flex-col items-start gap-1" role="status">
                <div className="flex w-full flex-wrap items-center gap-2">
                  <strong>{platform.name}</strong>
                  <Label type={Type.Flat} color={Color.Positive} size={Size.Sm}>Привязан</Label>
                  <Button className="ml-auto" type={Type.Flat} color={Color.Secondary} size={Size.Sm}
                    aria-label={`Отвязать профиль ${platform.name}`} onClick={() => unlink(platform)}>
                    Отвязать
                  </Button>
                </div>
                <span>{platform.contact}</span>
              </div>
            ) : (
              <Button
                key={platform.id}
                type={Type.Fill}
                color={Color.Brand}
                size={Size.Sm}
                onClick={() => link(platform)}
              >
                {platform.label}
              </Button>
            ))}
          </div>
        </Card.Content>
      </Card>
    </section>
  );
}
