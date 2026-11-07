'use client';

// Программа подбора — пространство HR. Выбирается в шапке оболочки и действует на всех разделах прототипа сразу.

import { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/hrm/ui/select';
import { cn } from '@/lib/cn';

import { DEFAULT_PROGRAM_ID, HRM_PROGRAMS, type HrmProgram } from '@/lib/hrm/programs';
export { DEFAULT_PROGRAM_ID, HRM_PROGRAMS, type HrmProgram };

const KEY = 'hrm:program';
const EXTRA_KEY = 'hrm:extra-programs';
const EVENT = 'hrm-program';
const LIST_EVENT = 'hrm-programs';

function readExtra(): HrmProgram[] {
  try {
    const raw = sessionStorage.getItem(EXTRA_KEY);
    const list = raw ? JSON.parse(raw) as unknown : [];
    if (!Array.isArray(list)) return [];
    return list.flatMap(item => {
      if (!item || typeof item !== 'object') return [];
      const id = (item as { id?: unknown }).id;
      const title = (item as { title?: unknown }).title;
      if (typeof id !== 'string' || typeof title !== 'string') return [];
      if (HRM_PROGRAMS.some(p => p.id === id)) return [];
      return [{ id, title }];
    });
  } catch {
    return [];
  }
}

/** Программы каталога и созданные в этой вкладке. */
export function allPrograms(): HrmProgram[] {
  return [...HRM_PROGRAMS, ...readExtra()];
}

/** Новая программа этой вкладки. Если название уже есть — возвращает её. */
export function addProgram(title: string): HrmProgram {
  const name = title.trim();
  const known = allPrograms().find(p => p.title.toLowerCase() === name.toLowerCase());
  if (known) return known;
  const program = { id: `p-${Math.random().toString(36).slice(2, 8)}`, title: name };
  try { sessionStorage.setItem(EXTRA_KEY, JSON.stringify([...readExtra(), program])); } catch { /* прототип */ }
  window.dispatchEvent(new Event(LIST_EVENT));
  return program;
}

function readProgram(): string {
  try {
    const id = localStorage.getItem(KEY);
    return allPrograms().some(p => p.id === id) ? id! : DEFAULT_PROGRAM_ID;
  } catch {
    return DEFAULT_PROGRAM_ID;
  }
}

/** Текущая программа и её смена; все экраны и вкладки узнают о смене сразу. */
export function useHrmProgram(): [string, (id: string) => void] {
  const [id, setId] = useState(DEFAULT_PROGRAM_ID);

  useEffect(() => {
    setId(readProgram());
    const sync = () => setId(readProgram());
    window.addEventListener('storage', sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const set = (next: string) => {
    setId(next);
    try { localStorage.setItem(KEY, next); } catch { /* прототип: выбор живёт до перезагрузки */ }
    window.dispatchEvent(new Event(EVENT));
  };

  return [id, set];
}

/** Монограмма пространства: первые буквы названия на фирменной плитке. */
function Monogram({ title, className }: { title: string; className?: string }) {
  const words = title.split(/\s+/);
  const letters = (words.length > 1 ? words.map(w => w[0]).join('') : title).slice(0, 2).toUpperCase();
  return (
    <span
      aria-hidden
      className={cn('flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary/15 text-xs font-semibold text-sidebar-primary', className)}
    >
      {letters}
    </span>
  );
}

/** Переключатель пространства в шапке: монограмма, название и подпись «Программа» мелким шрифтом. compact — только монограмма и название, для телефона. */
export function HrmProgramSelect({ compact = false }: { compact?: boolean }) {
  const [id, setId] = useHrmProgram();
  const [programs, setPrograms] = useState(HRM_PROGRAMS);
  useEffect(() => {
    const sync = () => setPrograms(allPrograms());
    sync();
    window.addEventListener(LIST_EVENT, sync);
    return () => window.removeEventListener(LIST_EVENT, sync);
  }, []);
  const current = programs.find(p => p.id === id) ?? programs[0];
  return (
    <Select value={id} onValueChange={setId}>
      <SelectTrigger
        aria-label="Программа подбора"
        className={cn(
          'h-11 shrink-0 gap-2 rounded-xl border-transparent bg-secondary py-0 pr-2.5 pl-2 hover:bg-secondary/70 dark:bg-secondary dark:hover:bg-secondary/70 data-[size=default]:h-11',
          compact ? 'max-w-36' : 'max-w-72',
        )}
      >
        <Monogram title={current.title} />
        <span className="flex min-w-0 flex-col items-start text-left leading-tight">
          {!compact && <span className="text-xs text-muted-foreground">Программа</span>}
          <SelectValue>
            <span className="truncate text-sm font-semibold">{current.title}</span>
          </SelectValue>
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="start" sideOffset={6} className="min-w-60">
        <div className="px-2 pt-1.5 pb-1 text-xs text-muted-foreground">Программа подбора</div>
        {programs.map(p => (
          <SelectItem key={p.id} value={p.id} className="gap-2.5 py-1.5">
            <Monogram title={p.title} className="size-6 text-[11px]" />
            <span className="truncate text-sm">{p.title}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
