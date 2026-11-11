import type { HrmState } from '@/lib/hrm/model';

export type UndoAction = () => void;
type Transaction = (recipe: (state: HrmState) => void, options?: { undo?: boolean }) => void;

/** Undo is available only while this transaction remains the latest store change. */
export function undoableTransaction(getState: () => HrmState, transact: Transaction, recipe: (state: HrmState) => void): UndoAction {
  const before = structuredClone(getState());
  transact(recipe);
  const after = getState();
  return () => {
    if (getState() !== after) throw new Error('После действия данные изменились. Отмена недоступна.');
    transact(state => {
      const nextId = state.nextId;
      Object.assign(state, structuredClone(before));
      state.nextId = Math.max(nextId, before.nextId);
    }, { undo: true });
  };
}
