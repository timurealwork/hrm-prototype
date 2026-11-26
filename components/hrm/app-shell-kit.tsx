'use client';

/**
 * Staff-оболочка прототипов на Alabuga kit: AppLayout + Header + Sidebar.
 * Заменяет AppShellDs на экранах, которые уже переводят на kit (сначала КК).
 */

import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { OptionsSelect } from '@/components/design-lab/filter-select';
import { LAB_AUTOMATIONS, LAB_FUNNELS, LAB_LEADS, LAB_MESSAGE_TEMPLATES, LAB_PROFILE, LAB_REQUESTS, LAB_VACANCIES, isBuilderRoute } from '@/components/design-lab/navigation';
import {
  BriefcaseIcon,
  MessageSquareTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  FunnelIcon,
  Link2Icon,
  MoonIcon,
  UserRoundCogIcon,
  UsersIcon,
} from 'lucide-react';
import {
  AppLayout,
  Header,
  HeaderInside,
  ListItem,
  Select,
  Sidebar,
  Switcher,
  useTheme,
  type AccountMenuProps,
} from '@games-alabuga/ui-kit-dev-redesign';
import { allPrograms, useHrmProgram } from '@/components/hrm/hr-program';
import { HrRoleProvider, useHrRole, type HrRole } from '@/components/hrm/hr-role';
import { HRM_USER } from '@/components/hrm/hrm-user';
import { useNotifications } from './notifications';
import { ProtoPage } from '@/components/hrm/proto-page';
import { useHrm } from './hrm-prototype-provider';
import { InsidePageBackContext } from './inside-page-navigation';
import { funnelCatalog } from '@/lib/hrm/funnels';
import { cn } from '@/lib/cn';
import './proto-motion.css';


export function HrmKitLogo() {
  return (
    <Image src="/brand/hrm-logo.png" alt="" width={28} height={28} className="size-7 object-contain" />
  );
}

const MENU_ITEMS = 'flex flex-col items-stretch gap-0_5 self-stretch border-t border-line px-6 pt-6 -mx-6';

const ROLE_OPTIONS: { value: HrRole; label: string }[] = [
  { value: 'base', label: 'Базовый HR' },
  { value: 'chief', label: 'Главный HR' },
];

/** Kit Select для роли и программы внутри AccountMenu. */
function AccountDivisionFields() {
  const { role, setRole } = useHrRole();
  const [programId, setProgramId] = useHrmProgram();
  const [programs, setPrograms] = useState(() => allPrograms());

  useEffect(() => {
    const sync = () => setPrograms(allPrograms());
    sync();
    window.addEventListener('hrm-programs', sync);
    return () => window.removeEventListener('hrm-programs', sync);
  }, []);

  return (
    <div className="flex flex-col items-stretch gap-3 self-stretch px-1">
      <Select
        label="Роль HR"
        size="sm"
        value={role}
        clearable={false}
        matchTriggerWidth
        options={ROLE_OPTIONS}
        onValueChange={v => { if (v === 'base' || v === 'chief') setRole(v); }}
      />
      <OptionsSelect
        label="Подразделение"
        size="sm"
        value={programId}
        clearable={false}
        options={programs.map(p => ({ value: p.id, label: p.title }))}
        onValueChange={v => { if (typeof v === 'string') setProgramId(v); }}
      />
    </div>
  );
}

/** Меню аккаунта по виду kit AccountMenu: роль/программа за «Сменить подразделение». */
export function useHrmAccountMenuProps(): Omit<AccountMenuProps, 'trigger'> {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'role'>('main');
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';

  const setIsOpen: Dispatch<SetStateAction<boolean>> = next => {
    setOpen(prev => {
      const value = typeof next === 'function' ? next(prev) : next;
      if (!value) setView('main');
      return value;
    });
  };

  const base = {
    fullName: HRM_USER.fullName,
    role: HRM_USER.role,
    isOpen: open,
    setIsOpen,
    logoutFn: () => setIsOpen(false),
  };

  if (view === 'role') {
    return {
      ...base,
      actionSlot: (
        <div key="role" data-hrm-menu className={cn(MENU_ITEMS, 'gap-3')}>
          <ListItem title="Назад" iconLeft={ChevronLeftIcon} onClick={() => setView('main')} />
          <AccountDivisionFields />
        </div>
      ),
    };
  }

  return {
    ...base,
    actionSlot: (
      <div key="main" data-hrm-menu className={MENU_ITEMS}>
        <ListItem
          title="Сменить подразделение"
          iconLeft={UserRoundCogIcon}
          iconRight={ChevronRightIcon}
          onClick={() => setView('role')}
        />
        <ListItem
          title="Привязать профили"
          iconLeft={Link2Icon}
          iconRight={ChevronRightIcon}
          onClick={() => {
            setIsOpen(false);
            router.push(LAB_PROFILE);
          }}
        />
        <ListItem
          title="Тёмная тема"
          iconLeft={MoonIcon}
          suffix={(
            <Switcher
              checked={dark}
              onChange={() => toggleTheme()}
              onClick={e => e.stopPropagation()}
            />
          )}
          onClick={() => toggleTheme()}
        />
      </div>
    ),
  };
}

export function AppShellKit({
  children,
  container = 'fill',
  size,
  defaultCollapsed = false,
  className,
}: {
  children: ReactNode;
  container?: 'fill' | (string & {});
  size?: number;
  /** Основные разделы по умолчанию видны вместе с названиями. */
  defaultCollapsed?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const builder = isBuilderRoute(pathname);
  const { state } = useHrm();
  const insideId = builder && pathname.match(/\/([^/]+)\/editor\/?$/)?.[1];
  const insideFunnel = insideId ? funnelCatalog(state).find(funnel => funnel.id === decodeURIComponent(insideId)) : undefined;
  const [insideBack, setInsideBack] = useState<(() => void) | null>(null);
  const navigation = [
    { id: LAB_LEADS, icon: UsersIcon, label: 'Лиды' },
    { id: LAB_FUNNELS, icon: FunnelIcon, label: 'Воронки' },
    { id: LAB_REQUESTS, icon: ClipboardListIcon, label: 'Заявки' },
    { id: LAB_VACANCIES, icon: BriefcaseIcon, label: 'Вакансии' },
    { id: LAB_MESSAGE_TEMPLATES, icon: MessageSquareTextIcon, label: 'Шаблоны сообщений' },
  ];
  const profileSettings = pathname.startsWith(LAB_PROFILE);
  const activeItemId = profileSettings ? undefined
    : pathname.startsWith(LAB_MESSAGE_TEMPLATES) ? LAB_MESSAGE_TEMPLATES
    : pathname.startsWith(LAB_VACANCIES) ? LAB_VACANCIES
    : pathname.startsWith(LAB_REQUESTS) ? LAB_REQUESTS
    : pathname.startsWith(LAB_AUTOMATIONS) || pathname.endsWith('/automations') || pathname.startsWith(LAB_FUNNELS) || pathname.startsWith('/proto/voronki/') ? LAB_FUNNELS
    : LAB_LEADS;
  const staffSection = pathname.startsWith(LAB_REQUESTS) || pathname.startsWith(LAB_VACANCIES) || pathname.startsWith(LAB_MESSAGE_TEMPLATES);
  const accountMenuProps = useHrmAccountMenuProps();
  const notifications = useNotifications();

  return (
    <div data-layout={insideFunnel ? 'insidePage' : undefined} className={cn('h-[100svh] hrm-motion', className)}>
      <HrRoleProvider>
        <InsidePageBackContext.Provider value={setInsideBack}>
          <AppLayout
            container={container}
            size={size}
            className={cn(
              'h-full min-h-0',
              // Отступы как у Sidebar (spacing-5 = 12px): сами, не через inset —
              // иначе h-full у детей съедает padding-bottom AppLayout.
              '[--app-layout-inset-end:0px] [--app-layout-inset-bottom:0px]',
              // Скролл без полосы (! — иначе global.css * { scrollbar-width: thin }).
              '[&_main]:[scrollbar-gutter:auto]! [&_main]:[scrollbar-width:none]! [&_main]:[-ms-overflow-style:none]! [&_main::-webkit-scrollbar]:hidden! [&_main::-webkit-scrollbar]:w-0! [&_main::-webkit-scrollbar]:h-0!',
            )}
            header={insideFunnel ? <HeaderInside
              title={insideFunnel.title}
              onBackClick={() => { if (insideBack) insideBack(); else router.replace(LAB_FUNNELS); }}
              showActionButton={false}
              showThemeSwitcher showNotification notificationCount={notifications.count}
              onNotificationClick={notifications.show} accountMenuProps={accountMenuProps}
              backButtonTestId="funnel-back"
            /> :
              <Header
                logo={<HrmKitLogo />}
                title="HRM"
                showThemeSwitcher
                showNotification
                notificationCount={notifications.count}
                onNotificationClick={notifications.show}
                showMenuButton={false}
                accountMenuProps={accountMenuProps}
              />
            }
            sidebar={!builder && (
              <Sidebar
                items={navigation}
                activeItemId={activeItemId}
                defaultCollapsed={defaultCollapsed}
                onItemClick={href => router.push(href)}
              />
            )}
          >
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pr-[var(--spacing-5)]">
              <ProtoPage pageKey={staffSection ? 'staff' : undefined}>{children}</ProtoPage>
            </div>
          </AppLayout>
        </InsidePageBackContext.Provider>
        {notifications.content}
      </HrRoleProvider>
    </div>
  );
}

