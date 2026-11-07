'use client';

// Роль HR в прототипе анкет. «Главный HR» — отдельное право менять персональные данные полученной анкеты.

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { NativeSelect, NativeSelectOption } from '@/components/hrm/ui/native-select';

export type HrRole = 'base' | 'chief';

const KEY = 'hrm:ankety:hr-role';

type HrRoleValue = {
  role: HrRole;
  setRole: (role: HrRole) => void;
  /** Отдельное право менять персональные данные полученной анкеты. */
  canEditPd: boolean;
};

const HrRoleContext = createContext<HrRoleValue | null>(null);

function readRole(): HrRole {
  if (typeof window === 'undefined') return 'base';
  return localStorage.getItem(KEY) === 'chief' ? 'chief' : 'base';
}

export function HrRoleProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<HrRole>('base');

  useEffect(() => {
    setRoleState(readRole());
    const sync = () => setRoleState(readRole());
    window.addEventListener('storage', sync);
    window.addEventListener('hrm-hr-role', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('hrm-hr-role', sync);
    };
  }, []);

  const setRole = (next: HrRole) => {
    setRoleState(next);
    localStorage.setItem(KEY, next);
    window.dispatchEvent(new Event('hrm-hr-role'));
  };

  return (
    <HrRoleContext.Provider value={{ role, setRole, canEditPd: role === 'chief' }}>
      {children}
    </HrRoleContext.Provider>
  );
}

export function useHrRole(): HrRoleValue {
  const ctx = useContext(HrRoleContext);
  if (ctx) return ctx;
  return { role: 'base', setRole: () => {}, canEditPd: false };
}

export function HrRoleSelect() {
  const { role, setRole } = useHrRole();
  return (
    <NativeSelect
      aria-label="Роль HR"
      value={role}
      onChange={e => setRole(e.target.value === 'chief' ? 'chief' : 'base')}
      className="w-40 shrink-0"
    >
      <NativeSelectOption value="base">Базовый HR</NativeSelectOption>
      <NativeSelectOption value="chief">Главный HR</NativeSelectOption>
    </NativeSelect>
  );
}
