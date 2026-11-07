'use client';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createSeed } from '@/lib/hrm/seed';
import { migrateLegacy, STORAGE_KEY } from '@/lib/hrm/migrate';
import { packWorkspace, restoreSeedEvents } from '@/lib/hrm/storage';
import { assertInvariants } from '@/lib/hrm/commands';
import type { HrmState } from '@/lib/hrm/model';
type Store = { get: () => HrmState; subscribe: (fn: () => void) => () => void; transact: (recipe: (s: HrmState) => void) => void; hydrate: () => void; ready: boolean; error: string };
function createStore(): Store {
  let state = createSeed(); const listeners = new Set<() => void>(); const emit = () => listeners.forEach(fn => fn());
  const store: Store = {
    get: () => state, subscribe: fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, ready: false, error: '',
    transact: recipe => {
      if (!store.ready || store.error) throw new Error(store.error || 'Дождитесь загрузки данных.');
      const next = structuredClone(state); recipe(next); assertInvariants(next); next.revision = state.revision + 1;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(packWorkspace(next))); } catch { throw new Error('Не удалось сохранить данные в браузере. Освободите место и повторите действие.'); }
      state = next; emit();
    },
    hydrate: () => { try { state = migrateLegacy(key => key === STORAGE_KEY ? localStorage.getItem(key) : sessionStorage.getItem(key)); restoreSeedEvents(state); assertInvariants(state); localStorage.setItem(STORAGE_KEY, JSON.stringify(packWorkspace(state))); } catch (e) { store.error = e instanceof Error ? e.message : 'Не удалось загрузить данные.'; } store.ready = true; emit(); }
  }; return store;
}
const Context = createContext<Store | null>(null);
export function HrmPrototypeProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore); const [ready, setReady] = useState(false);
  useEffect(() => { store.hydrate(); setReady(true); const change = (event: StorageEvent) => { if (event.key === STORAGE_KEY) store.hydrate(); }; window.addEventListener('storage', change); return () => window.removeEventListener('storage', change); }, [store]);
  return <Context.Provider value={store}>{!ready ? <div className="p-8 text-muted-foreground" role="status">Загружаем HRM…</div> : store.error ? <div className="p-8" role="alert">{store.error}</div> : children}</Context.Provider>;
}
export function useHrm() { const store = useContext(Context); if (!store) throw new Error('Отсутствует общее состояние HRM.'); const state = useSyncExternalStore(store.subscribe, store.get, store.get); return { state, transact: store.transact, getState: store.get }; }
