'use client';
import Link from 'next/link';
import { Button, Card, Size, Text } from '@games-alabuga/ui-kit-dev-redesign';
import { AppShellKit } from '@/components/hrm/app-shell-kit';
import { LeadsLayout } from './leads-layout';
import { LAB_LEADS, LAB_FUNNELS, LAB_AUTOMATIONS } from './navigation';

export function HomeScreen() {
  return <LeadsLayout><AppShellKit><div className="lab-home lab-stack"><Text as="h1" variant="h2" weight="bold">HRM</Text><Text>Выберите раздел</Text><div className="lab-home-grid">
    <Card size={Size.Sm} title="Лиды" subtitle="Создание, поиск, данные кандидатов и канбан"><Card.Content><Button asChild><Link href={LAB_LEADS}>Открыть лидов</Link></Button></Card.Content></Card>
    <Card size={Size.Sm} title="Воронки" subtitle="Создание воронок, настройка этапов и переходов"><Card.Content><Button asChild><Link href={LAB_FUNNELS}>Открыть воронки</Link></Button></Card.Content></Card>
    <Card size={Size.Sm} title="Автоматизация" subtitle="Бизнес-процессы, конструктор и журнал выполнения"><Card.Content><Button asChild><Link href={LAB_AUTOMATIONS}>Открыть автоматизацию</Link></Button></Card.Content></Card>
  </div></div></AppShellKit></LeadsLayout>;
}
