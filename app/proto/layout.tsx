import { HrmPrototypeProvider } from '@/components/hrm/hrm-prototype-provider';
import { ProtoUiKitProvider } from '@/components/hrm/proto-ui-kit-provider';
import type { ReactNode } from 'react';
import { Geist, Roboto_Flex } from 'next/font/google';
import { ProtoShell } from '@/components/develop/proto-shell';
import './proto-theme.css';

// Один шрифт HRM — Geist, шрифт shadcn по умолчанию (T-39). Грузится здесь, на сервере; в теме `.hrm` он — токен --font-sans.
const hrmSans = Geist({ subsets: ['latin', 'cyrillic'], display: 'swap' });
// Шрифт нашей дизайн-системы — для темы .hrm-ds (макет Figma).
const hrmDs = Roboto_Flex({ subsets: ['latin', 'cyrillic'], display: 'swap' });

/**
 * Прототипы Develop: `/proto/<эпик>/<фича>/<роль>/…`.
 * UI: Alabuga kit (`ProtoUiKitProvider`) + наследие `.hrm` / `hrm/ui` до перевода экранов.
 * Устройство — Десктоп 1512 / Телефон 375.
 */
export const metadata = { title: 'Прототип — HRM' };

export default function ProtoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="proto-theme dark">
      {/* Семейство шрифта — в переменную темы: так его получают и порталы на body (у body тоже класс .hrm). */}
      <style>{`.hrm{--font-hrm-sans:${hrmSans.style.fontFamily};--font-hrm-ds:${hrmDs.style.fontFamily}}`}</style>
      <ProtoUiKitProvider>
        <HrmPrototypeProvider>
          <ProtoShell>{children}</ProtoShell>
        </HrmPrototypeProvider>
      </ProtoUiKitProvider>
    </div>
  );
}
