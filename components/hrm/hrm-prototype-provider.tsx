'use client';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createSeed } from '@/lib/hrm/seed';
import { migrateLegacy, STORAGE_KEY } from '@/lib/hrm/migrate';
import { packWorkspace, restoreSeedEvents } from '@/lib/hrm/storage';
import { assertInvariants } from '@/lib/hrm/commands';
import type { HrmState } from '@/lib/hrm/model';
import { reconcileAutomations } from '@/lib/automation/live';
import { ensureOfficeHiring } from '@/lib/automation/office-hiring';
import { showNotification } from './show-notification';
type Store = { get: () => HrmState; subscribe: (fn: () => void) => () => void; transact: (recipe: (s: HrmState) => void, options?: { undo?: boolean }) => void; hydrate: (fromStorageEvent?: boolean) => void; ready: boolean; error: string };
function createStore(): Store {
  let state = createSeed(); const listeners = new Set<() => void>(); const emit = () => listeners.forEach(fn => fn());
  const store: Store = {
    get: () => state, subscribe: fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, ready: false, error: '',
    transact: (recipe, options) => {
      if (!store.ready || store.error) throw new Error(store.error || 'Дождитесь загрузки данных.');
      const persisted = localStorage.getItem(STORAGE_KEY);
      if (persisted && (JSON.parse(persisted) as HrmState).revision !== state.revision) throw new Error('Данные изменены в другом окне. Дождитесь обновления и повторите действие.');
      const next = structuredClone(state); recipe(next); assertInvariants(next); if (!options?.undo) reconcileAutomations(state, next); assertInvariants(next); next.revision = state.revision + 1;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(packWorkspace(next))); } catch { throw new Error('Не удалось сохранить данные в браузере. Освободите место и повторите действие.'); }
      state = next; emit();
    },
    hydrate: (fromStorageEvent = false) => {
      try {
        const persisted = localStorage.getItem(STORAGE_KEY);
        const next = migrateLegacy(key => key === STORAGE_KEY ? persisted : sessionStorage.getItem(key));
        restoreSeedEvents(next);
        if (!fromStorageEvent) ensureOfficeHiring(next);
        assertInvariants(next);
        // A write here during a storage event would notify the originating tab again.
        if (!fromStorageEvent) {
          const snapshot = JSON.stringify(packWorkspace(next));
          if (snapshot !== persisted) localStorage.setItem(STORAGE_KEY, snapshot);
        }
        state = next;
        store.error = '';
      } catch (e) {
        store.error = e instanceof Error ? e.message : 'Не удалось загрузить данные.';
      }
      store.ready = true;
      emit();
    },
  }; return store;
}
const Context = createContext<Store | null>(null);
export function HrmPrototypeProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore); const [ready, setReady] = useState(false);
  useEffect(() => {
    store.hydrate();
    setReady(true);
    const change = (event: StorageEvent) => {
      if (event.storageArea === localStorage && event.key === STORAGE_KEY) store.hydrate(true);
    };
    window.addEventListener('storage', change);
    return () => window.removeEventListener('storage', change);
  }, [store]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function schedule() {
      clearTimeout(timer);
      if (!store.ready || store.error) return;
      const now = Date.now();
      let due = Infinity;
      for (const { simulation } of Object.values(store.get().runs ?? {})) {
        if (simulation.status === 'running') { due = now; break; }
        if (simulation.status !== 'waiting') continue;
        for (const pending of simulation.pending) {
          if (pending.kind === 'duration' && pending.due !== undefined) due = Math.min(due, pending.due);
        }
      }
      if (!Number.isFinite(due)) return;
      timer = setTimeout(() => {
        if (Date.now() < due) { schedule(); return; }
        try { store.transact(() => {}); }
        catch (error) { showNotification((error as Error).message, 'error'); }
      }, Math.min(2_147_483_647, Math.max(0, due - now)));
    }
    const unsubscribe = store.subscribe(schedule);
    document.addEventListener('visibilitychange', schedule);
    schedule();
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [store]);
  return <Context.Provider value={store}>{!ready ? <div className="p-8 text-muted-foreground" role="status">Загружаем HRM…</div> : store.error ? <div className="p-8" role="alert">{store.error}</div> : children}</Context.Provider>;
}
export function useHrm() { const store = useContext(Context); if (!store) throw new Error('Отсутствует общее состояние HRM.'); const state = useSyncExternalStore(store.subscribe, store.get, store.get); return { state, transact: store.transact, getState: store.get }; }
