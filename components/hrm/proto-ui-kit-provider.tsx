'use client';

import { UIKitProvider, useTheme } from '@games-alabuga/ui-kit-dev-redesign';
import '@games-alabuga/ui-kit-dev-redesign/styles.css';
import { useEffect, type ReactNode } from 'react';
import './notification-stack.css';

const KIT_THEME_KEY = 'ui-kit-color-theme';

/**
 * Приложение использует классы `light`/`dark`, UI Kit — `themes_light`/`themes_dark`.
 * Синхронизируем классы с темой kit; иначе светлые токены текста на тёмном фоне.
 */
function SyncKitHtmlTheme({ children }: { children: ReactNode }) {
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    try {
      if (!localStorage.getItem(KIT_THEME_KEY)) setTheme('dark');
    } catch {
      setTheme('dark');
    }
  }, [setTheme]);

  useEffect(() => {
    const root = document.documentElement;
    const dark = theme === 'dark';
    root.classList.toggle('themes_dark', dark);
    root.classList.toggle('themes_light', !dark);
    root.classList.toggle('dark', dark);
    root.classList.toggle('light', !dark);
    root.style.colorScheme = dark ? 'dark' : 'light';
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const dark = root.classList.contains('themes_dark') || theme === 'dark';
      if (dark && root.classList.contains('light')) {
        root.classList.remove('light', 'themes_light');
        root.classList.add('dark', 'themes_dark');
        root.style.colorScheme = 'dark';
      }
      if (!dark && root.classList.contains('dark') && !root.classList.contains('themes_light')) {
        root.classList.remove('dark', 'themes_dark');
        root.classList.add('light', 'themes_light');
        root.style.colorScheme = 'light';
      }
    };
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, [theme]);

  return children;
}

/** Provider и CSS kit только для `/proto`. */
export function ProtoUiKitProvider({ children }: { children: ReactNode }) {
  return (
    <UIKitProvider>
      <SyncKitHtmlTheme>{children}</SyncKitHtmlTheme>
    </UIKitProvider>
  );
}
