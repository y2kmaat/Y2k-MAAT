import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { AppData } from './types';
import { reducer, type Action } from './reducer';
import { clearData, loadData, saveData } from '../lib/storage';
import { formatMoney } from '../lib/format';

interface Store {
  data: AppData;
  dispatch: (a: Action) => void;
  /** Formats cents in the person's chosen currency. */
  money: (cents: number, opts?: { sign?: boolean }) => string;
  storageError: string | null;
  dismissStorageError: () => void;
  firstRun: boolean;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const initial = useRef(loadData());
  const [data, dispatch] = useReducer(reducer, initial.current.data);
  const [storageError, setStorageError] = useState<string | null>(initial.current.error ?? null);
  const skipSave = useRef(true);

  useEffect(() => {
    // Don't overwrite unreadable saved data on the very first render.
    if (skipSave.current) {
      skipSave.current = false;
      if (initial.current.error) return;
    }
    const err = saveData(data);
    setStorageError((prev) => (err ? err : prev && prev.startsWith('Saving failed') ? null : prev));
  }, [data]);

  const resetAll = useCallback(() => {
    clearData();
    dispatch({ type: 'data/reset' });
  }, []);

  const money = useCallback((c: number, opts?: { sign?: boolean }) => formatMoney(c, data.settings.currency, opts), [data.settings.currency]);

  const value = useMemo<Store>(
    () => ({ data, dispatch, money, storageError, dismissStorageError: () => setStorageError(null), firstRun: initial.current.firstRun, resetAll }),
    [data, money, storageError, resetAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
